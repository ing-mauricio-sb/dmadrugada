import type { Money } from "@/lib/catalog/types";

/**
 * Payment abstraction.
 *
 * Nothing here mentions Culqi. The day merchant credentials arrive, a
 * `CulqiProvider` implements this same interface and an env var switches it on
 * — the cart, the checkout and the admin panel do not change.
 */

export type PaymentMethodId =
  | "manual_yape" // QR + the customer uploads a screenshot, a human approves
  | "cash_on_delivery" // cash or card machine at the door
  | "yape_otp" // Culqi: phone + 6-digit approval code (2-minute TTL)
  | "card";

export type PaymentStatus =
  | "pending" // created, nothing has happened yet
  | "requires_action" // waiting on the customer (upload a receipt, enter OTP)
  | "in_review" // a human has to approve it (manual Yape)
  | "paid"
  | "failed"
  | "expired";

/**
 * Allowed transitions. Payment state only ever moves forward: a webhook that
 * arrives late must not be able to walk `paid` back to `pending`.
 */
const TRANSITIONS: Record<PaymentStatus, PaymentStatus[]> = {
  pending: ["requires_action", "in_review", "paid", "failed", "expired"],
  requires_action: ["in_review", "paid", "failed", "expired"],
  in_review: ["paid", "failed"],
  paid: [], // terminal
  failed: [], // terminal — a retry creates a new intent
  expired: [], // terminal
};

export function canTransition(
  from: PaymentStatus,
  to: PaymentStatus,
): boolean {
  return TRANSITIONS[from].includes(to);
}

/** What the client should do next. The server decides; the client obeys. */
export type ClientAction =
  | { type: "none" }
  | { type: "show_qr"; imageUrl: string; phone: string; holder: string }
  | { type: "upload_receipt" }
  | { type: "enter_otp"; publicKey: string }
  | { type: "redirect"; url: string };

export type PaymentIntent = {
  /** Our id, not the provider's. Lives in the URL so it survives an app-switch. */
  id: string;
  orderId: string;
  method: PaymentMethodId;
  status: PaymentStatus;
  /** Authoritative amount, always computed server-side. */
  amountCents: Money;
  currency: "PEN";
  /** Provider's own reference, once there is one. */
  providerRef?: string;
  clientAction: ClientAction;
  expiresAt?: string;
  createdAt: string;
};

export type CreateIntentInput = {
  orderId: string;
  /** Read from the persisted order — never accepted from the browser. */
  amountCents: Money;
  method: PaymentMethodId;
};

export interface PaymentProvider {
  readonly name: string;
  supports(method: PaymentMethodId): boolean;
  createIntent(input: CreateIntentInput): Promise<PaymentIntent>;
  /**
   * Re-reads the truth from the provider. Webhook payloads are treated as a
   * hint that something changed, never as the change itself — Culqi does not
   * sign its webhooks, so the payload alone is spoofable.
   */
  syncStatus(intentId: string): Promise<PaymentIntent>;
}

/**
 * Methods available for a given basket.
 *
 * Yape's internet-purchase ceiling is S/2,000 per day. Offering it above that
 * produces a checkout that silently fails to render, so it is filtered out
 * before the user can pick it.
 */
export const YAPE_MAX_CENTS = soles(2000);

function soles(amount: number): Money {
  return Math.round(amount * 100);
}

export function availableMethods(totalCents: Money): PaymentMethodId[] {
  const methods: PaymentMethodId[] = ["cash_on_delivery"];
  if (totalCents <= YAPE_MAX_CENTS) methods.push("manual_yape");
  return methods;
}

export const METHOD_LABELS: Record<PaymentMethodId, string> = {
  manual_yape: "Yape / Plin",
  cash_on_delivery: "Efectivo o tarjeta al recibir",
  yape_otp: "Yape (código de aprobación)",
  card: "Tarjeta",
};
