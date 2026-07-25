import "server-only";

import { productById } from "@/lib/catalog/local-catalog";
import {
  describeSelections,
  unitPrice,
  validateSelections,
} from "@/lib/catalog/pricing";
import { zoneById } from "@/lib/zones";
import type { Money } from "@/lib/catalog/types";
import type { CreateOrderInput, Order, OrderLine } from "./types";

/**
 * Turns a client request into a priced order.
 *
 * This is the trust boundary. The browser sends only ids and quantities; every
 * price is looked up here from the live catalog. A client that posts
 * `unitPrice: 1` gets charged the real amount, because its number is never read.
 *
 * `server-only` makes the import fail the build if a client component ever
 * pulls this in — which would leak the pricing logic and, later, POS credentials.
 */

export type ComputeResult =
  | { ok: true; order: Omit<Order, "id" | "ref" | "createdAt" | "status"> }
  | { ok: false; error: string };

export function computeOrder(input: CreateOrderInput): ComputeResult {
  const zone = zoneById(input.delivery.zoneId);
  if (!zone) {
    return { ok: false, error: "La zona de entrega no es válida." };
  }

  const lines: OrderLine[] = [];

  for (const item of input.items) {
    const product = productById(item.productId);
    if (!product) {
      return { ok: false, error: `"${item.productId}" ya no está en la carta.` };
    }
    if (product.available === false) {
      return { ok: false, error: `${product.name} se agotó.` };
    }

    // Re-run the same validation the sheet ran. The client's checks are a
    // courtesy; these are the ones that count.
    const problems = validateSelections(product, item.selections);
    if (problems.length > 0) {
      return {
        ok: false,
        error: `${product.name}: ${problems[0].message.toLowerCase()}.`,
      };
    }

    const price = unitPrice(product, item.selections);
    const optionsLabel = describeSelections(product, item.selections);

    lines.push({
      productId: product.id,
      productName: product.name,
      qty: item.qty,
      unitPrice: price,
      lineTotal: price * item.qty,
      optionsLabel,
      note: item.note,
    });
  }

  const subtotal: Money = lines.reduce((sum, l) => sum + l.lineTotal, 0);
  const deliveryFee = zone.fee;

  return {
    ok: true,
    order: {
      lines,
      subtotal,
      deliveryFee,
      total: subtotal + deliveryFee,
      delivery: input.delivery,
      zoneName: zone.name,
      paymentMethod: input.paymentMethod,
    },
  };
}

/** Short, readable, unambiguous reference: "DM-4F2A". Avoids 0/O and 1/I. */
export function makeOrderRef(): string {
  const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  let out = "";
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  for (const b of bytes) out += alphabet[b % alphabet.length];
  return `DM-${out}`;
}
