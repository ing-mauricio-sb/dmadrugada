/**
 * Central business constants for D'Madrugada.
 *
 * ⚠️ Items marked [confirmar] are still placeholder data carried over from v1.
 * Everything the owner has confirmed is marked [confirmado].
 */

/** [confirmado] WhatsApp number orders currently land on: +51 912 564 796 */
export const WA_NUMBER = "51912564796";

export const IG_URL = "https://www.instagram.com/dmadrugadacix/";
export const TIKTOK_URL = "https://www.tiktok.com/@dmadrugadacix";
export const FB_URL = "https://www.facebook.com/p/D-Madrugada-100083219564387/";

export const SITE = {
  name: "D'Madrugada",
  /** [confirmado] Domain the owner intends to use. */
  url: "https://dmadrugada.com",
  tagline: "Comida en la madrugada",
  city: "Chiclayo",
  region: "Lambayeque",
  country: "Perú",
  /** [confirmado] 9:00 PM — 4:30 AM, every day. */
  hoursText: "9:00 PM — 4:30 AM",
  hoursShort: "9PM · 4:30AM",
  opens: "21:00",
  closes: "04:30",
  /** Minutes past midnight, used by the open/closed clock. Closing wraps past midnight. */
  opensMinutes: 21 * 60,
  closesMinutes: 4 * 60 + 30,
  /** [confirmar] Shown as the delivery estimate in the context bar. */
  etaText: "25 - 40 min",
} as const;

/** WhatsApp deep link with an optional prefilled Spanish message. */
export function waLink(
  message = "Hola D'Madrugada 🌙, quiero hacer un pedido:",
): string {
  return `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(message)}`;
}

// Opening-hours logic lives in `lib/hours.ts` — see `openStateAt`. It used to
// be duplicated here, which meant two answers to the same question could drift
// apart, and the copy here used the device clock instead of Lima time.
