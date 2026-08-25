import type { Menu, Product } from "@/lib/catalog/types";
import { speakPrice } from "./speech";

/**
 * Generates the "LA CARTA" block of the system prompt from the live catalog.
 *
 * Names and BASE prices only — spoken, never digits. Modifier options and
 * their price deltas arrive on demand through `open_product` (putting all of
 * them here would add ~6 KB of tokens to every single turn). Required groups
 * are named so the agent knows to ask before adding.
 *
 * Anti-drift: `menu-digest.test.ts` compares this output against a committed
 * snapshot. Changing a price in the catalog without regenerating the snapshot
 * (npm run voice:digest) BREAKS the test — that is the whole point. Without
 * it, the agent quotes stale prices within days.
 */
export function menuDigest(menu: Menu): string {
  const lines: string[] = [];

  for (const category of menu.categories) {
    const products = menu.products.filter((p) => p.categoryId === category.id);
    if (products.length === 0) continue;

    lines.push("");
    lines.push(
      category.blurb ? `${category.label} — ${category.blurb}` : category.label,
    );
    for (const product of products) {
      lines.push(productLine(product));
    }
  }

  return lines.join("\n").trim();
}

function productLine(product: Product): string {
  // The [id: …] bracket is the ONLY place the model learns each product's
  // tool argument — without it, add_to_cart/open_product get invented ids
  // and every add fails as "no_existe". The prompt forbids ever SPEAKING
  // internal codes; carrying them for tool use is not saying them.
  const parts = [
    `- ${product.name} [id: ${product.id}]: ${speakPrice(product.basePrice)}. ${product.desc}`,
  ];

  const required = (product.groups ?? []).filter((g) => g.min >= 1);
  const optional = (product.groups ?? []).filter((g) => g.min === 0);

  if (required.length > 0) {
    parts.push(
      ` Antes de agregarlo se elige: ${required
        .map((g) => g.label.toLowerCase())
        .join(" y ")}.`,
    );
  }
  if (optional.length > 0) {
    parts.push(
      ` Tiene ${optional.map((g) => g.label.toLowerCase()).join(" y ")} opcionales.`,
    );
  }
  if (product.available === false) {
    parts.push(" Por ahora agotado.");
  }

  return parts.join("");
}
