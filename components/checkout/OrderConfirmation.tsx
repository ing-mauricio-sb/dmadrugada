"use client";

import Image from "next/image";
import Link from "next/link";
import { useSyncExternalStore } from "react";

/** Detection is advisory only — it changes guidance text, never behaviour. */
const IN_APP_BROWSER =
  /(Instagram|FBAN|FBAV|TikTok|BytedanceWebview|musical_ly)/i;

const noopSubscribe = () => () => {};

/** Seeded PRNG: the sky must be identical on server and client renders. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CONFETTI_COLORS = ["#ffbe00", "#ffd24d", "#0074ff", "#e9f2ff", "#ffffff"];

const CONFETTI = (() => {
  const rand = mulberry32(20260725);
  return Array.from({ length: 42 }, () => ({
    left: rand() * 100,
    size: 6 + rand() * 8,
    delay: rand() * 5,
    duration: 4.5 + rand() * 3.5,
    color: CONFETTI_COLORS[Math.floor(rand() * CONFETTI_COLORS.length)],
    round: rand() > 0.6,
  }));
})();

const STARS = (() => {
  const rand = mulberry32(42);
  return Array.from({ length: 28 }, () => ({
    left: rand() * 100,
    top: rand() * 60,
    size: 1.5 + rand() * 2.5,
    delay: rand() * 3,
    duration: 2.5 + rand() * 2.5,
  }));
})();

/**
 * Order success — the one screen that earns a full-bleed moment.
 *
 * A midnight sky (the brand IS la madrugada), twinkling stars and slow
 * confetti behind a staggered entrance: mascot, check, headline, then the
 * hand-off card. Everything decorative is CSS-only and `aria-hidden`; the
 * global reduced-motion rule collapses it all for users who opt out.
 *
 * The WhatsApp hand-off stays a link the user taps, not an automatic
 * redirect: popup blockers and in-app browsers eat programmatic navigation,
 * and a failed auto-redirect would leave the customer thinking the order
 * vanished.
 */
export function OrderConfirmation({
  orderRef,
  waUrl,
}: {
  orderRef: string;
  waUrl?: string;
}) {
  // A browser-only value that never changes after load. useSyncExternalStore
  // gives the server a defined snapshot (false), so there is no hydration
  // mismatch and no cascading render from a mount effect.
  const inAppBrowser = useSyncExternalStore(
    noopSubscribe,
    () => IN_APP_BROWSER.test(navigator.userAgent),
    () => false,
  );

  return (
    <div className="relative min-h-dvh overflow-hidden bg-[radial-gradient(ellipse_at_top,var(--color-blue-deep),var(--color-night)_60%)]">
      {/* The sky: stars above, confetti falling through. Pure decoration. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        {STARS.map((s, i) => (
          <span
            key={`s${i}`}
            className="animate-twinkle absolute rounded-full bg-paper"
            style={{
              left: `${s.left}%`,
              top: `${s.top}%`,
              width: s.size,
              height: s.size,
              animationDelay: `${s.delay}s`,
              animationDuration: `${s.duration}s`,
            }}
          />
        ))}
        {CONFETTI.map((c, i) => (
          <span
            key={`c${i}`}
            className="animate-confetti absolute"
            style={{
              left: `${c.left}%`,
              top: "-4%",
              width: c.size,
              height: c.round ? c.size : c.size * 0.5,
              background: c.color,
              borderRadius: c.round ? "50%" : "2px",
              animationDelay: `${c.delay}s`,
              animationDuration: `${c.duration}s`,
            }}
          />
        ))}
      </div>

      <div className="relative mx-auto flex min-h-dvh w-full max-w-lg flex-col items-center justify-center px-4 py-12 text-center">
        <div className="animate-rise relative" style={{ animationDelay: "0.05s" }}>
          <Image
            src="/mascota.png"
            alt=""
            width={140}
            height={140}
            priority
            className="animate-float-soft"
          />
          <span
            className="animate-scale-in absolute -right-2 bottom-1 grid size-11 place-items-center rounded-full bg-amber ring-4 ring-[var(--color-night)]"
            style={{ animationDelay: "0.35s" }}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6" fill="none">
              <path
                d="M5 12.5l4.5 4.5L19 7.5"
                stroke="var(--color-ink)"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="draw-check"
                style={{ animationDelay: "0.55s" }}
              />
            </svg>
          </span>
        </div>

        <h1
          className="animate-rise mt-6 font-display text-4xl font-extrabold text-paper"
          style={{ animationDelay: "0.2s" }}
        >
          ¡Pedido listo!
        </h1>
        <p
          className="animate-rise mt-2 text-paper/70"
          style={{ animationDelay: "0.3s" }}
        >
          Tu código de pedido es
        </p>
        <p
          className="animate-rise font-display text-3xl font-extrabold text-amber"
          style={{ animationDelay: "0.35s" }}
        >
          {orderRef}
        </p>

        <div
          className="animate-rise mt-6 w-full rounded-2xl bg-paper p-4 text-left shadow-[0_12px_40px_rgba(0,0,0,0.35)]"
          style={{ animationDelay: "0.45s" }}
        >
          <h2 className="font-display font-bold text-ink">Último paso</h2>
          <p className="mt-1 text-sm text-muted">
            Envíanos el pedido por WhatsApp para confirmarlo. Ya lo dejamos
            escrito, solo tienes que darle enviar.
          </p>

          {waUrl ? (
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 flex h-12 items-center justify-center rounded-full bg-wa font-extrabold text-ink"
            >
              Enviar por WhatsApp
            </a>
          ) : (
            <p className="mt-4 text-sm font-bold text-danger">
              No pudimos preparar el mensaje. Escríbenos indicando tu código{" "}
              {orderRef}.
            </p>
          )}

          {inAppBrowser && (
            <p className="mt-3 text-xs text-muted">
              Estás viendo esto dentro de otra app. Si el botón no abre
              WhatsApp, abre esta página en Safari o Chrome.
            </p>
          )}
        </div>

        <Link
          href="/cuenta"
          className="animate-rise mt-5 flex h-12 w-full items-center justify-center rounded-full bg-amber font-extrabold text-ink"
          style={{ animationDelay: "0.55s" }}
        >
          Ver pedidos
        </Link>
        <Link
          href="/"
          className="animate-rise mt-3 inline-block min-h-11 font-bold text-paper/80 underline"
          style={{ animationDelay: "0.65s" }}
        >
          Volver al menú
        </Link>
      </div>
    </div>
  );
}
