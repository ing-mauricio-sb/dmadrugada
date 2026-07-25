import type {
  CartLine,
  Money,
  ModifierGroup,
  Product,
  SelectedOption,
} from "./types";

/** Renders cents as soles: 1800 → "S/ 18", 1850 → "S/ 18.50". */
export function formatPrice(cents: Money): string {
  const soles = cents / 100;
  return soles % 1 === 0 ? `S/ ${soles}` : `S/ ${soles.toFixed(2)}`;
}

/** Renders a modifier's price delta. Zero is shown explicitly, not hidden. */
export function formatDelta(cents: Money): string {
  if (cents === 0) return "+S/ 0";
  const sign = cents > 0 ? "+" : "−";
  return `${sign}${formatPrice(Math.abs(cents))}`;
}

/** Convenience for authoring the catalog in soles: `soles(18.5)` → 1850. */
export function soles(amount: number): Money {
  return Math.round(amount * 100);
}

export function findGroup(
  product: Product,
  groupId: string,
): ModifierGroup | undefined {
  return product.groups?.find((g) => g.id === groupId);
}

export function findOption(product: Product, sel: SelectedOption) {
  return findGroup(product, sel.groupId)?.options.find(
    (o) => o.id === sel.optionId,
  );
}

/**
 * Price of one unit of a product with the given selections.
 * Unknown selections contribute 0 rather than throwing — a stale cart
 * restored from localStorage must degrade, not crash the page.
 */
export function unitPrice(
  product: Product,
  selections: SelectedOption[],
): Money {
  return selections.reduce((sum, sel) => {
    const option = findOption(product, sel);
    return option ? sum + option.priceDelta * sel.qty : sum;
  }, product.basePrice);
}

export function lineTotal(line: CartLine): Money {
  return line.unitPrice * line.qty;
}

export function cartSubtotal(lines: CartLine[]): Money {
  return lines.reduce((sum, line) => sum + lineTotal(line), 0);
}

export type ValidationError = {
  groupId: string;
  message: string;
};

/**
 * Checks required groups and per-group caps.
 *
 * This runs on the client to guide the user, and again on the server because
 * the client is manipulable. The returned order matches the group order so
 * the sheet can scroll to the first offender.
 */
export function validateSelections(
  product: Product,
  selections: SelectedOption[],
): ValidationError[] {
  const errors: ValidationError[] = [];

  // Walk the INPUT first, not just the schema. Iterating only over the
  // product's groups silently ignores any selection whose group or option does
  // not belong to this product — the request would be accepted as valid and
  // the stray data forwarded on to whatever consumes the order.
  for (const sel of selections) {
    const group = findGroup(product, sel.groupId);
    if (!group) {
      errors.push({
        groupId: sel.groupId,
        message: "Esa opción ya no está disponible",
      });
      continue;
    }
    if (!group.options.some((o) => o.id === sel.optionId)) {
      errors.push({
        groupId: sel.groupId,
        message: "Esa opción ya no está disponible",
      });
    }
  }
  if (errors.length > 0) return errors;

  for (const group of product.groups ?? []) {
    const chosen = selections.filter((s) => s.groupId === group.id);
    const count = chosen.reduce((sum, s) => sum + s.qty, 0);

    if (count < group.min) {
      errors.push({
        groupId: group.id,
        message:
          group.min === 1
            ? "Elige una opción para continuar"
            : `Elige al menos ${group.min} opciones`,
      });
      continue;
    }

    if (count > group.max) {
      errors.push({
        groupId: group.id,
        message: `Puedes elegir hasta ${group.max}`,
      });
      continue;
    }

    for (const sel of chosen) {
      const option = findOption(product, sel);
      if (!option) continue;
      if (option.available === false) {
        errors.push({
          groupId: group.id,
          message: `"${option.label}" se agotó — elige otra opción`,
        });
        break;
      }
      if (sel.qty > (option.maxPerLine ?? 1)) {
        errors.push({
          groupId: group.id,
          message: `Máximo ${option.maxPerLine} de "${option.label}"`,
        });
        break;
      }
    }
  }

  return errors;
}

/**
 * Human-readable summary of a line's options: "Acevichada · Papas fritas".
 *
 * Single definition on purpose — it was duplicated between the cart screen and
 * the server-side order builder, which is exactly how the receipt and the
 * on-screen order start disagreeing.
 */
export function describeSelections(
  product: Product,
  selections: SelectedOption[],
): string {
  return selections
    .map((sel) => {
      const option = findOption(product, sel);
      if (!option) return null;
      return sel.qty > 1 ? `${option.label} ×${sel.qty}` : option.label;
    })
    .filter(Boolean)
    .join(" · ");
}

/** Pre-selects the first available option of every required single-choice group. */
export function defaultSelections(product: Product): SelectedOption[] {
  const defaults: SelectedOption[] = [];
  for (const group of product.groups ?? []) {
    if (group.min >= 1 && group.max === 1) {
      const first = group.options.find((o) => o.available !== false);
      if (first) {
        defaults.push({ groupId: group.id, optionId: first.id, qty: 1 });
      }
    }
  }
  return defaults;
}
