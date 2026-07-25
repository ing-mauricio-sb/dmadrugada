import Image from "next/image";
import type { Product } from "@/lib/catalog/types";

/**
 * Product photo, or a deliberate stand-in for one.
 *
 * The business has no dish photography yet, so "no photo" is the normal state,
 * not an error state. A grey box with a broken-image icon would read as a bug;
 * a tinted tile with the category's glyph reads as a designed placeholder and
 * still marks exactly where the real photo will go.
 *
 * When `product.image` arrives, nothing else in the layout has to change.
 */

/** One tint + glyph per category. Falls back gracefully for new categories. */
const CATEGORY_ART: Record<string, { glyph: string; tint: string }> = {
  alitas: { glyph: "🍗", tint: "bg-amber/25" },
  broaster: { glyph: "🍗", tint: "bg-amber/20" },
  chaufas: { glyph: "🍚", tint: "bg-sky" },
  salchipapas: { glyph: "🍟", tint: "bg-amber/30" },
  hamburguesas: { glyph: "🍔", tint: "bg-cream" },
  bebidas: { glyph: "🥤", tint: "bg-sky" },
};

const FALLBACK = { glyph: "🍽️", tint: "bg-sky" };

export function ProductImage({
  product,
  className = "",
  sizes = "80px",
  glyphClass = "text-3xl",
}: {
  product: Product;
  className?: string;
  sizes?: string;
  glyphClass?: string;
}) {
  const art = CATEGORY_ART[product.categoryId] ?? FALLBACK;

  if (product.image) {
    return (
      <div
        className={`relative overflow-hidden rounded-2xl border-2 border-hair ${className}`}
      >
        <Image
          src={product.image}
          alt=""
          fill
          sizes={sizes}
          className="object-cover"
        />
      </div>
    );
  }

  return (
    <div
      // aria-hidden: the dish name is right beside it, so announcing a
      // decorative glyph would only add noise for screen readers.
      aria-hidden="true"
      className={`grid place-items-center rounded-2xl border-2 border-dashed border-hair ${art.tint} ${className}`}
    >
      <span className={glyphClass}>{art.glyph}</span>
    </div>
  );
}
