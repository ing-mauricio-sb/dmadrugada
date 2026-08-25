import { MENU, productById } from "@/lib/catalog/local-catalog";
import type { Product } from "@/lib/catalog/types";

/**
 * Resolves the product reference a voice tool receives.
 *
 * The model gets ids inside the menu digest (`[id: alitas-8]`), but LLMs and
 * ASR being what they are, it will sometimes send the NAME it just spoke
 * ("Alitas x8", "alitas x8", "combo de alitas"). Rejecting those turns a
 * perfectly clear request into "se nos quemó algo acá" — so the lookup takes
 * exact id first, then an accent/case-insensitive name match, then a unique
 * containment match. Ambiguity returns null: guessing between "Chaufa de
 * pollo" and "Chaufa mixto" would put the wrong dish in the cart.
 *
 * Pure module — testable under `node --test`.
 */

function norm(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLocaleLowerCase("es-PE")
    .trim();
}

export function resolveProduct(ref: string | undefined): Product | undefined {
  if (!ref) return undefined;

  const exact = productById(ref);
  if (exact) return exact;

  const wanted = norm(ref);
  if (!wanted) return undefined;

  const byName = MENU.products.filter((p) => norm(p.name) === wanted);
  if (byName.length === 1) return byName[0];

  // Containment only when it is UNIQUE — never guess between siblings.
  const containing = MENU.products.filter(
    (p) => norm(p.name).includes(wanted) || wanted.includes(norm(p.name)),
  );
  return containing.length === 1 ? containing[0] : undefined;
}
