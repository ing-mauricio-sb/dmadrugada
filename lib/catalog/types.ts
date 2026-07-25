/**
 * Catalog domain types.
 *
 * These are the types the UI talks to. When the POS API lands, its response
 * shape gets mapped into these — components never see the POS payload.
 */

/**
 * Money is stored as whole cents (céntimos), never as a float of soles.
 *
 * `18.10 + 0.20` evaluates to 18.299999999999997 in JS. In a cart with a
 * handful of modifiers those errors compound into totals that disagree with
 * the POS and with the amount actually charged. Integers can't drift.
 */
export type Money = number;

export type ModifierOption = {
  /** Stable opaque id. Never derive this from the label. */
  id: string;
  label: string;
  /** Price change vs. the base product. 0 is meaningful — shown as "+S/ 0". */
  priceDelta: Money;
  /** Defaults to true. Set false to render it struck through and disabled. */
  available?: boolean;
  /** Allows "up to 3 extra sauces" on a single option. Defaults to 1. */
  maxPerLine?: number;
};

/**
 * A group of choices attached to a product.
 *
 * `min`/`max` express every case we need without extra flags:
 *   { min: 1, max: 1 }  required single choice  → radios  ("Elige tu salsa")
 *   { min: 0, max: 1 }  optional single choice  → radios + a "ninguno" escape
 *   { min: 0, max: N }  optional multi choice   → checkboxes ("Agregados")
 *   { min: 2, max: 2 }  "pick exactly two"      → checkboxes with a hard cap
 */
export type ModifierGroup = {
  id: string;
  label: string;
  min: number;
  max: number;
  options: ModifierOption[];
};

export type Category = {
  id: string;
  label: string;
  /** Short line shown under the section heading. */
  blurb?: string;
};

export type Product = {
  id: string;
  categoryId: string;
  name: string;
  desc: string;
  basePrice: Money;
  /**
   * Optional from day one. The business has no real dish photography yet, so
   * cards must look intentional without it — not like a broken image slot.
   */
  image?: string;
  tag?: "top" | "nuevo";
  available?: boolean;
  /** No groups → the product can be added straight from the menu in one tap. */
  groups?: ModifierGroup[];
};

/** One chosen option inside a cart line. `qty` supports "2 × extra cheese". */
export type SelectedOption = {
  groupId: string;
  optionId: string;
  qty: number;
};

export type CartLine = {
  /** Canonical identity — see `lineKey()`. Two lines with the same key merge. */
  key: string;
  productId: string;
  qty: number;
  selections: SelectedOption[];
  /** Free-text kitchen note, e.g. "sin cebolla". Part of the line identity. */
  note?: string;
  /**
   * Unit price frozen when the line was added. If the POS changes a price
   * mid-session the displayed total doesn't shift under the user; the server
   * revalidates against the live catalog at confirmation time.
   */
  unitPrice: Money;
};

export type Menu = {
  categories: Category[];
  products: Product[];
};
