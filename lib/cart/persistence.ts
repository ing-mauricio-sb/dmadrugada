import { z } from "zod";
import type { CartLine } from "@/lib/catalog/types";
import { lineKey } from "@/lib/catalog/line-key";
import { LIMITS } from "@/lib/limits";

/**
 * Versioned so a schema change invalidates old carts instead of crashing on
 * them. v1 keyed lines by product name; anything stored under the old key is
 * unreadable here by design.
 */
const STORAGE_KEY = "dmadrugada-cart-v2";

const SelectedOptionSchema = z.object({
  groupId: z.string().min(1),
  optionId: z.string().min(1),
  qty: z.number().int().min(1).max(LIMITS.MAX_OPTION_QTY),
});

const CartLineSchema = z.object({
  key: z.string().min(1),
  productId: z.string().min(1),
  qty: z.number().int().min(1).max(LIMITS.MAX_LINE_QTY),
  selections: z.array(SelectedOptionSchema).max(LIMITS.MAX_SELECTIONS_PER_LINE),
  note: z.string().max(LIMITS.MAX_NOTE_LENGTH).optional(),
  unitPrice: z.number().int().min(0),
});

/**
 * localStorage is untrusted input: it survives across deploys, users can edit
 * it, and a half-written value can be truncated.
 *
 * Lines are validated one by one rather than as a whole array. Validating the
 * array meant a single bad line — one left over from an older schema, say —
 * discarded the customer's entire order.
 */
export function loadCart(): CartLine[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const valid = parsed.flatMap((line) => {
      const result = CartLineSchema.safeParse(line);
      return result.success ? [result.data] : [];
    });

    // Recompute every key from its own contents instead of trusting the stored
    // one. A stored cart outlives deploys, so the day `lineKey`'s format
    // changes, old lines would stop matching new ones and the same dish with
    // the same options would sit in the cart twice, refusing to merge.
    // Recomputing makes the format self-healing; merging cleans up any carts
    // that already fragmented.
    const merged = new Map<string, CartLine>();
    for (const line of valid) {
      const key = lineKey(line.productId, line.selections, line.note);
      const existing = merged.get(key);
      if (existing) {
        existing.qty = Math.min(
          existing.qty + line.qty,
          LIMITS.MAX_LINE_QTY,
        );
      } else {
        merged.set(key, { ...line, key });
      }
    }

    return [...merged.values()].slice(0, LIMITS.MAX_CART_LINES);
  } catch {
    // Private mode, disabled storage, or malformed JSON. Not worth surfacing.
    return [];
  }
}

export function saveCart(lines: CartLine[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
  } catch {
    // Quota exceeded or Safari private mode. The in-memory cart still works.
  }
}

export function clearStoredCart(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* nothing to do */
  }
}

/**
 * Whether storage actually works. In-app browsers (Instagram, TikTok) and
 * Safari private mode can throw on write, so feature-detect by probing rather
 * than sniffing the user agent.
 */
export function storageWorks(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const probe = "__dm_probe__";
    window.localStorage.setItem(probe, "1");
    window.localStorage.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}
