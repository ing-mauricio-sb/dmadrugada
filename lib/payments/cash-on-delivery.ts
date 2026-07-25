import "server-only";

import type {
  CreateIntentInput,
  PaymentIntent,
  PaymentMethodId,
  PaymentProvider,
} from "./types";

/**
 * Cash or card machine at the door.
 *
 * Not a stopgap until "real" payments arrive: for neighbourhood food delivery
 * in Peru this is likely the majority of orders, and it costs 0% versus the
 * ~3.44% a gateway takes. On a S/30 ticket that difference is roughly a sol
 * per order. It stays a first-class method permanently.
 */
export class CashOnDeliveryProvider implements PaymentProvider {
  readonly name = "cash_on_delivery";

  supports(method: PaymentMethodId): boolean {
    return method === "cash_on_delivery";
  }

  async createIntent(input: CreateIntentInput): Promise<PaymentIntent> {
    return {
      id: crypto.randomUUID(),
      orderId: input.orderId,
      method: "cash_on_delivery",
      status: "pending",
      amountCents: input.amountCents,
      currency: "PEN",
      // Nothing for the customer to do — the courier settles it in person.
      clientAction: { type: "none" },
      createdAt: new Date().toISOString(),
    };
  }

  async syncStatus(intentId: string): Promise<PaymentIntent> {
    throw new Error(
      `CashOnDeliveryProvider.syncStatus(${intentId}): requires order storage`,
    );
  }
}
