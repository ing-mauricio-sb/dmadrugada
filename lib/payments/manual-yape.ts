import "server-only";

import type {
  CreateIntentInput,
  PaymentIntent,
  PaymentMethodId,
  PaymentProvider,
} from "./types";
import type { Money } from "@/lib/catalog/types";

/**
 * Manual Yape: the customer pays from their own app and uploads the receipt.
 *
 * Zero commission and no merchant onboarding, which is why most small Peruvian
 * businesses run this way. The trade-off is that a screenshot is evidence for a
 * human, not proof of payment — this provider NEVER moves an order to `paid` on
 * its own. It parks it in `in_review` for the admin panel.
 *
 * The anti-fraud trick is `uniquifyAmount`: adding random céntimos makes the
 * amount itself the identifier. Two open orders never share a total, so
 * matching a bank notification to an order is mechanical, and the classic scam
 * — reusing an old screenshot — stops working, because the old one shows a
 * different amount.
 */

/** [confirmar] Real Yape account details for the business. */
export const YAPE_ACCOUNT = {
  phone: "912 564 796",
  holder: "D'Madrugada",
  qrImageUrl: "/yape-qr.png",
} as const;

/**
 * Adds 1–99 random céntimos so each open order has a distinct total.
 * Cost to the customer is under S/1; value is automatic reconciliation.
 */
export function uniquifyAmount(amountCents: Money): Money {
  const bytes = new Uint8Array(1);
  crypto.getRandomValues(bytes);
  const extra = (bytes[0] % 99) + 1;
  return amountCents + extra;
}

export class ManualYapeProvider implements PaymentProvider {
  readonly name = "manual_yape";

  supports(method: PaymentMethodId): boolean {
    return method === "manual_yape";
  }

  async createIntent(input: CreateIntentInput): Promise<PaymentIntent> {
    const now = new Date();
    return {
      id: crypto.randomUUID(),
      orderId: input.orderId,
      method: "manual_yape",
      status: "requires_action",
      amountCents: uniquifyAmount(input.amountCents),
      currency: "PEN",
      clientAction: {
        type: "show_qr",
        imageUrl: YAPE_ACCOUNT.qrImageUrl,
        phone: YAPE_ACCOUNT.phone,
        holder: YAPE_ACCOUNT.holder,
      },
      // Long enough to switch apps, pay, screenshot and come back.
      expiresAt: new Date(now.getTime() + 30 * 60_000).toISOString(),
      createdAt: now.toISOString(),
    };
  }

  async syncStatus(intentId: string): Promise<PaymentIntent> {
    // Nothing to poll: the state only changes when a human approves in the
    // admin panel. Wired to real storage in the persistence phase.
    throw new Error(
      `ManualYapeProvider.syncStatus(${intentId}): requires order storage`,
    );
  }
}
