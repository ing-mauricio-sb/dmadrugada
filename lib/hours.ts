import { defaultArea } from "./service-areas";

/**
 * Opening-hours logic for a service window that crosses midnight (21:00 → 04:30).
 *
 * Everything above `orderingPolicy` is arithmetic with one right answer.
 * `orderingPolicy` is where the business decision lives.
 */

export type OpenState = {
  isOpen: boolean;
  /** Minutes until the state flips. Drives the "abre en 40 min" copy. */
  minutesUntilChange: number;
};

/**
 * Peru is UTC-5 year-round — no daylight saving — so a fixed offset is exact.
 *
 * Using the device clock instead would tell a visitor whose phone is on the
 * wrong timezone (or a traveller) that a shop open right now is closed. A
 * meaningful slice of this traffic arrives from Instagram on phones with
 * whatever clock they have.
 *
 * `Intl.DateTimeFormat` is avoided on purpose: it reports hour "24" at midnight
 * under several locales, which silently breaks the midnight-crossing maths.
 */
const LIMA_OFFSET_MS = -5 * 3_600_000;

/** Minutes past midnight in Lima, regardless of where the visitor is. */
export function limaMinutes(now: Date): number {
  const lima = new Date(now.getTime() + LIMA_OFFSET_MS);
  return lima.getUTCHours() * 60 + lima.getUTCMinutes();
}

/**
 * Open/closed state for a service area.
 *
 * Takes the area rather than reading a global: a second city can open and
 * close at different times, and the caller decides which one it is asking
 * about. Defaults to the current city so existing callers keep working.
 */
export function openStateAt(
  now: Date,
  area: { opensMinutes: number; closesMinutes: number } = defaultArea(),
): OpenState {
  const minutes = limaMinutes(now);
  const { opensMinutes, closesMinutes } = area;
  const DAY = 24 * 60;

  // Open from 21:00 to midnight, or from midnight to 04:30.
  const isOpen = minutes >= opensMinutes || minutes < closesMinutes;

  if (isOpen) {
    const untilClose =
      minutes < closesMinutes
        ? closesMinutes - minutes
        : DAY - minutes + closesMinutes;
    return { isOpen: true, minutesUntilChange: untilClose };
  }

  return { isOpen: false, minutesUntilChange: opensMinutes - minutes };
}

/** "2 h 15 min" / "40 min" — for the closed-state copy. */
export function humanizeMinutes(total: number): string {
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  if (hours === 0) return `${minutes} min`;
  if (minutes === 0) return `${hours} h`;
  return `${hours} h ${minutes} min`;
}

// ---------------------------------------------------------------------------

export type OrderingPolicy = {
  /** Can the user put things in the cart at all? */
  canBrowse: boolean;
  /** Can the user actually submit the order right now? */
  canSubmit: boolean;
  /** Label for the primary CTA. */
  ctaLabel: string;
  /** Explanation shown near the CTA. Empty string when open — no noise. */
  notice: string;
};

/**
 * What a visitor is allowed to do given the current open state.
 *
 * Business decision (owner, this session): while closed the visitor can browse
 * and build a cart, but cannot submit. The cart survives in localStorage until
 * the kitchen opens.
 *
 * The alternatives were blocking everything (loses the early visitor) and
 * accepting scheduled orders (promises a slot the kitchen has no way to see
 * until the POS integration exists).
 */
export function orderingPolicy(state: OpenState): OrderingPolicy {
  if (state.isOpen) {
    return {
      canBrowse: true,
      canSubmit: true,
      ctaLabel: "Ver pedido",
      notice: "",
    };
  }

  return {
    canBrowse: true,
    canSubmit: false,
    // 12-hour label: SITE.opens is "21:00", and "Abrimos 21:00 PM" reads wrong.
    ctaLabel: "Abrimos 9:00 PM",
    notice: `Estamos cerrados. Abrimos en ${humanizeMinutes(
      state.minutesUntilChange,
    )} — arma tu pedido y te esperamos.`,
  };
}
