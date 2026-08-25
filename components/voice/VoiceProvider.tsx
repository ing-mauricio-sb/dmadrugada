"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import { useCart } from "@/lib/cart/store";
import { productById } from "@/lib/catalog/local-catalog";
import { useIsDesktop } from "@/lib/use-is-desktop";
import { isInAppUserAgent } from "@/lib/webview";
import { registerHandlers } from "@/lib/voice/bridge";
import { buildHandlers } from "@/lib/voice/handlers";
import { clearHighlight } from "@/lib/voice/highlight";
import {
  VoiceSessionProvider,
  useElevenLabsSession,
  type TranscriptEntry,
  type VoiceStatus,
} from "@/lib/voice/adapters/elevenlabs";
import { routeFromPathname } from "@/lib/voice/routes";
import { speakPrice } from "@/lib/voice/speech";
import { useToast } from "@/components/ui/Toast";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { VoiceButton } from "./VoiceButton";
import { VoiceTranscript } from "./VoiceTranscript";
import {
  VoiceConsent,
  hasVoiceConsent,
  storeVoiceConsent,
} from "./VoiceConsent";

/**
 * Session orchestration for the voice assistant.
 *
 * Mounted INSIDE CartProvider (it reads the cart) and inside ToastProvider —
 * voice actions announce through the same toast live region the UI already
 * uses; a parallel channel would make screen readers hear everything twice.
 *
 * The stale-closure defence: the dependency-less useEffect below re-registers
 * fresh handlers into the module-level bridge on EVERY render. The SDK only
 * ever holds stable wrappers (see adapters/elevenlabs.ts), so it can never
 * capture a ten-minute-old setQty.
 */

type VoiceApi = {
  /** False until the browser proves it can do this at all. */
  supported: boolean;
  status: VoiceStatus;
  /** True while consent/mic/session-fetch are in flight, before the SDK connects. */
  requesting: boolean;
  transcript: TranscriptEntry[];
  /** Tap handler for the FAB: starts, or hangs up if already live. */
  toggle: () => void;
};

const VoiceContext = createContext<VoiceApi | null>(null);

export function useVoice(): VoiceApi | null {
  return useContext(VoiceContext);
}

const noopSubscribe = () => () => {};

const MAX_TRANSCRIPT_ENTRIES = 60;

export function VoiceProvider({ children }: { children: ReactNode }) {
  // The SDK demands its own provider above any useConversation call; keeping
  // it here means no other file ever learns that detail.
  return (
    <VoiceSessionProvider>
      <VoiceRuntime>{children}</VoiceRuntime>
    </VoiceSessionProvider>
  );
}

function VoiceRuntime({ children }: { children: ReactNode }) {
  const cart = useCart();
  const router = useRouter();
  const pathname = usePathname();
  const isDesktop = useIsDesktop();
  const { showToast } = useToast();

  // Browser-only facts with a defined server snapshot — no hydration mismatch.
  const supportsMedia = useSyncExternalStore(
    noopSubscribe,
    () => Boolean(navigator.mediaDevices?.getUserMedia),
    () => false,
  );
  const inAppBrowser = useSyncExternalStore(
    noopSubscribe,
    () => isInAppUserAgent(navigator.userAgent),
    () => false,
  );

  const [sheet, setSheet] = useState<"none" | "consent" | "webview">("none");
  const [requesting, setRequesting] = useState(false);
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [escalationUrl, setEscalationUrl] = useState<string | null>(null);
  const [panelOpen, setPanelOpen] = useState(true);

  const session = useElevenLabsSession({
    onTranscript: (entry) =>
      setTranscript((prev) => [...prev.slice(-MAX_TRANSCRIPT_ENTRIES + 1), entry]),
    onDisconnect: () => {
      // The ring must not outlive the call; the WhatsApp button MUST — the
      // customer needs it precisely after hanging up.
      clearHighlight();
    },
    onError: () => {
      showToast("Se cortó la llamada. Inténtalo de nuevo.", "danger");
    },
  });

  // Fresh handlers every render — the whole point of the bridge. setQty and
  // remove change identity with `lines` (store.tsx:145); re-registering here
  // means an invoke can never touch a ten-minute-old cart.
  useEffect(() => {
    registerHandlers(
      buildHandlers({
        lines: cart.lines,
        count: cart.count,
        subtotal: cart.subtotal,
        add: cart.add,
        setQty: cart.setQty,
        remove: cart.remove,
        isDesktop,
        navigate: (path) => router.push(path),
        onEscalate: (waUrl) => {
          setEscalationUrl(waUrl);
          setPanelOpen(true);
        },
      }),
    );
  });

  // Contextual updates: one debounced line whenever the cart or the screen
  // changes, so "¿qué tengo?" needs zero tools. 400 ms keeps a qty-stepper
  // spree from spamming the model (doc 04 §4.2.2).
  const live = session.status === "listening" || session.status === "speaking";
  useEffect(() => {
    if (!live) return;
    const timer = setTimeout(() => {
      const route = routeFromPathname(pathname) ?? "menu";
      session.sendContextualUpdate(
        `[contexto] pagina=${route}; items=${cart.count}; subtotal=${speakPrice(cart.subtotal)}`,
      );
    }, 400);
    return () => clearTimeout(timer);
    // `session` is deliberately not a dep: its identity refreshes per render
    // and would retrigger this effect without any real change underneath.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart.count, cart.subtotal, pathname, live]);

  const stop = useCallback(() => {
    session.stop();
    clearHighlight();
  }, [session]);

  // iOS kills the tab on app-switch (Yape, WhatsApp): a zombie call keeps
  // billing minutes. Same event the cart store already uses to flush.
  useEffect(() => {
    const onPageHide = () => stop();
    window.addEventListener("pagehide", onPageHide);
    return () => window.removeEventListener("pagehide", onPageHide);
  }, [stop]);

  const begin = useCallback(async () => {
    setRequesting(true);
    // A new call starts clean: last call's words and hand-off don't belong.
    setTranscript([]);
    setEscalationUrl(null);
    setPanelOpen(true);
    try {
      // Mic first: iOS requires the permission prompt to trace back to a
      // user gesture, and warming it here surfaces denial before we spend a
      // session request on it.
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((track) => track.stop());
      } catch {
        showToast(
          "No pudimos usar tu micrófono. Revisa el permiso en tu navegador.",
          "danger",
        );
        return;
      }

      // Item summary is built by CODE from the store — never model text.
      const itemsResumen =
        cart.lines
          .map((line) => {
            const name = productById(line.productId)?.name ?? "producto";
            return `${line.qty}× ${name}`;
          })
          .join(", ")
          .slice(0, 200) || undefined;

      const response = await fetch("/api/voice/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // Without a timeout, a hung request leaves `requesting` true forever
        // and the toggle() guard makes the FAB unreachable until a reload —
        // the "fails mute" failure mode this project treats as risk #1.
        signal: AbortSignal.timeout(8_000),
        body: JSON.stringify({
          page: routeFromPathname(pathname) ?? "menu",
          cartCount: cart.count,
          subtotalCents: cart.subtotal,
          itemsResumen,
        }),
      });

      if (!response.ok) {
        showToast(
          "La voz no está disponible en este momento. Escríbenos por WhatsApp.",
          "info",
        );
        return;
      }

      const data = (await response.json()) as {
        signedUrl: string;
        dynamicVariables: Record<string, string>;
      };

      // Fire-and-forget by design in SDK v1.12: connection state flows back
      // through the provider and surfaces as `status`.
      session.start({
        signedUrl: data.signedUrl,
        dynamicVariables: data.dynamicVariables,
      });
    } catch {
      showToast("No se pudo iniciar la llamada. Inténtalo de nuevo.", "danger");
    } finally {
      setRequesting(false);
    }
  }, [cart.count, cart.lines, cart.subtotal, pathname, session, showToast]);

  const toggle = useCallback(() => {
    if (session.status !== "idle") {
      stop();
      return;
    }
    if (requesting) return;
    if (inAppBrowser) {
      // Risk #1 of the whole project: in Instagram/TikTok webviews
      // getUserMedia hangs silently. NEVER fail mute — explain the way out.
      setSheet("webview");
      return;
    }
    if (!hasVoiceConsent()) {
      setSheet("consent");
      return;
    }
    void begin();
  }, [begin, inAppBrowser, requesting, session.status, stop]);

  const acceptConsent = useCallback(() => {
    storeVoiceConsent();
    setSheet("none");
    void begin();
  }, [begin]);

  const api: VoiceApi = {
    supported: supportsMedia || inAppBrowser,
    status: session.status,
    requesting,
    transcript,
    toggle,
  };

  return (
    <VoiceContext.Provider value={api}>
      {children}

      {api.supported && (
        <VoiceButton
          status={session.status}
          requesting={requesting}
          onToggle={toggle}
        />
      )}

      {panelOpen && (session.status !== "idle" || escalationUrl !== null) && (
        <VoiceTranscript
          entries={transcript}
          status={session.status}
          escalationUrl={escalationUrl}
          onDismiss={() => setPanelOpen(false)}
        />
      )}

      <VoiceConsent
        open={sheet === "consent"}
        onAccept={acceptConsent}
        onDecline={() => setSheet("none")}
      />

      <BottomSheet
        open={sheet === "webview"}
        onClose={() => setSheet("none")}
        title="Ábrelo en tu navegador"
      >
        <p className="text-sm text-ink">
          Estás dentro de otra app y acá el micrófono no funciona. Toca los
          tres puntos de arriba y elige{" "}
          <span className="font-bold">Abrir en el navegador</span> para hablar
          con nosotros, o escríbenos por WhatsApp.
        </p>
        <div className="mt-5 grid gap-2 pb-2">
          <button
            type="button"
            onClick={() => setSheet("none")}
            className="h-12 rounded-full border-2 border-hair font-bold text-ink"
          >
            Entendido
          </button>
        </div>
      </BottomSheet>
    </VoiceContext.Provider>
  );
}
