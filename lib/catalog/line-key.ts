import type { SelectedOption } from "./types";

/**
 * Canonical identity of a cart line.
 *
 * Two "Alitas BBQ" with different extras are two separate lines. Two identical
 * ones are a single line with qty 2. Getting this wrong is subtle and costly:
 * v1 keyed lines by product *name*, which collapses every variant into one row.
 *
 * Three things make the key canonical:
 *
 * 1. Duplicate selections are merged. `[{o,qty:1},{o,qty:1}]` and `[{o,qty:2}]`
 *    are the same dish at the same price; without merging they produce
 *    different keys and the cart shows two rows for one order.
 * 2. The result is sorted. Otherwise picking cheese→bacon and bacon→cheese
 *    yield different strings for an identical order.
 * 3. It is serialised as JSON, and grouping never round-trips through a
 *    delimiter. Ids will eventually come from the POS and notes are free text,
 *    so any separator character is a latent boundary bug.
 */
export function lineKey(
  productId: string,
  selections: SelectedOption[],
  note?: string,
): string {
  // Keyed by the JSON of the id pair so no character is reserved.
  const merged = new Map<string, { pair: [string, string]; qty: number }>();

  for (const s of selections) {
    const pair: [string, string] = [s.groupId, s.optionId];
    const id = JSON.stringify(pair);
    const existing = merged.get(id);
    if (existing) existing.qty += s.qty;
    else merged.set(id, { pair, qty: s.qty });
  }

  const canonical = [...merged.values()]
    .sort(
      (a, b) =>
        a.pair[0].localeCompare(b.pair[0]) || a.pair[1].localeCompare(b.pair[1]),
    )
    .map(({ pair, qty }) => [pair[0], pair[1], qty]);

  return JSON.stringify([productId, canonical, note?.trim() ?? ""]);
}
