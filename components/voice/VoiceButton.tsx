"use client";

import type { VoiceStatus } from "@/lib/voice/adapters/elevenlabs";

/**
 * The voice trigger. Fixed bottom-right at z-30: BELOW toasts (z-50) and
 * CartBar (z-40). Routes with their own bottom bar raise `--fab-lift` from
 * CSS (globals.css keys off #cart-bar / #checkout-submit-mobile), so it never
 * covers a CTA.
 *
 * Idle it is a labelled PILL — "Conversa con nuestro asesor de ventas" — so
 * first-time visitors know the mic exists and that THEY start it (nothing
 * listens until this button is pressed; the consent panel gates the first
 * time). During a call it collapses to a compact circle.
 *
 * States are DERIVED from the SDK status — this component owns no state of
 * its own, so it can never disagree with the actual call.
 */

const LABELS: Record<VoiceStatus, string> = {
  idle: "Conversa con nuestro asesor de ventas",
  connecting: "Conectando con el asesor",
  listening: "Te está escuchando. Toca para colgar",
  speaking: "El asesor está hablando. Toca para colgar",
};

function MicIcon({ className }: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="9" y="2" width="6" height="12" rx="3" />
      <path d="M5 10v1a7 7 0 0 0 14 0v-1" />
      <path d="M12 18v4" />
    </svg>
  );
}

export function VoiceButton({
  status,
  requesting,
  onToggle,
}: {
  status: VoiceStatus;
  requesting: boolean;
  onToggle: () => void;
}) {
  const busy = requesting || status === "connecting";
  const live = status === "listening" || status === "speaking";

  const positionStyle = {
    bottom: "calc(env(safe-area-inset-bottom) + var(--fab-lift, 0.75rem))",
  };

  if (!busy && !live) {
    // Idle: the labelled invitation. The customer always starts the call.
    return (
      <button
        type="button"
        onClick={onToggle}
        data-voice-status="idle"
        className="fixed right-3 z-30 flex h-12 max-w-[calc(100vw-1.5rem)] items-center gap-2 rounded-full border-2 border-blue bg-blue-deep pr-5 pl-4 shadow-[0_6px_20px_rgba(7,33,66,0.3)] transition-transform hover:scale-[1.03]"
        style={positionStyle}
      >
        <MicIcon className="size-5 shrink-0 text-paper" />
        <span className="truncate text-sm font-extrabold text-paper">
          Conversa con nuestro asesor de ventas
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={busy ? LABELS.connecting : LABELS[status]}
      data-voice-status={busy ? "connecting" : status}
      className={`fixed right-3 z-30 grid size-14 place-items-center rounded-full border-2 shadow-[0_6px_20px_rgba(7,33,66,0.3)] transition-colors ${
        live
          ? status === "speaking"
            ? "border-amber bg-amber text-ink"
            : "border-blue bg-blue-deep text-paper"
          : "border-blue bg-paper text-blue-ink"
      } ${busy ? "animate-pulse" : ""}`}
      style={positionStyle}
    >
      {live ? (
        // Sound bars while the call is live — visually "this is a call now".
        <span aria-hidden="true" className="flex items-end gap-0.5">
          <span className="h-3 w-1 rounded-full bg-current" />
          <span className="h-5 w-1 rounded-full bg-current" />
          <span className="h-2.5 w-1 rounded-full bg-current" />
          <span className="h-4 w-1 rounded-full bg-current" />
        </span>
      ) : (
        <MicIcon className="size-6" />
      )}
    </button>
  );
}
