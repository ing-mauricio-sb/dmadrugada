"use client";

import type { Product } from "@/lib/catalog/types";
import { formatPrice } from "@/lib/catalog/pricing";
import { ProductImage } from "./ProductImage";

type Props = {
  product: Product;
  /** Opens the modifier sheet. */
  onOpen: (product: Product) => void;
  /** One-tap add, only offered when the product has no choices to make. */
  onQuickAdd: (product: Product) => void;
  /** Units of this product in the cart, across every variant of it. */
  inCart: number;
};

/**
 * A menu entry.
 *
 * Two columns: square thumbnail on the left, everything else on the right —
 * name, description, and a bottom row pairing the price with the CTA.
 *
 * The CTA shares a row with the price rather than taking a third column: at
 * 390px a labelled button in its own column left ~144px for the text, which
 * squeezed a one-line description onto three lines.
 */
const CARD_SHELL =
  "grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 rounded-2xl border-2 border-hair bg-paper p-3 sm:h-full sm:gap-4";

export function ProductCard({ product, onOpen, onQuickAdd, inCart }: Props) {
  const soldOut = product.available === false;
  const hasChoices = (product.groups?.length ?? 0) > 0;

  // One label for every product. "Elegir" vs "Agregar" leaked an internal
  // distinction — whether the dish happens to have modifier groups — that the
  // customer neither knows nor cares about. Both paths end in the same place:
  // the dish is added. The accessible name still says where the tap leads.
  const actionAriaLabel = hasChoices
    ? `Agregar ${product.name}: elegir opciones`
    : `Agregar ${product.name} al pedido`;

  // data-product-id makes the card addressable by the voice assistant's
  // highlight resolver — on BOTH returns: "is the chaufa available?" must be
  // able to point at a sold-out card too.
  if (soldOut) {
    return (
      <div data-product-id={product.id} className={`${CARD_SHELL} opacity-50`}>
        <ProductImage
          product={product}
          className="size-20 shrink-0"
          sizes="80px"
          glyphClass="text-3xl"
        />

        <div className="flex min-w-0 flex-col sm:h-full">
          <h3 className="font-display text-lg leading-tight font-bold text-ink sm:text-xl">
            {product.name}
          </h3>
          <p className="mt-1 text-sm text-muted lg:text-base">{product.desc}</p>

          <div className="mt-2 flex items-center justify-between gap-2 sm:mt-auto sm:pt-2">
            <p className="font-display font-bold text-muted sm:text-lg">
              {formatPrice(product.basePrice)}
            </p>
            <span className="rounded-full bg-hair px-3 py-2 text-xs font-extrabold text-ink">
              Agotado
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div data-product-id={product.id} className={CARD_SHELL}>
      <ProductImage
        product={product}
        className="size-20 shrink-0"
        sizes="80px"
        glyphClass="text-3xl"
      />

      <div className="flex min-w-0 flex-col sm:h-full">
        <button
          type="button"
          onClick={() => onOpen(product)}
          className="min-w-0 rounded-xl text-left"
        >
          <h3 className="font-display text-lg leading-tight font-bold text-ink sm:text-xl">
            {product.name}
            {product.tag === "top" && (
              <span className="badge-amber ml-2 align-middle text-[0.65rem] uppercase">
                Top
              </span>
            )}
          </h3>
          <p className="mt-1 text-sm text-muted lg:text-base">{product.desc}</p>
        </button>

        {/* `mt-auto` from `sm` pins this row to the bottom, so every CTA in a
            grid row lines up even when descriptions wrap differently. */}
        <div className="mt-2 flex items-center justify-between gap-2 sm:mt-auto sm:pt-2">
          <p className="font-display font-bold text-blue-ink sm:text-lg">
            {formatPrice(product.basePrice)}
          </p>

          <button
            type="button"
            onClick={() => (hasChoices ? onOpen(product) : onQuickAdd(product))}
            aria-label={`${actionAriaLabel}${
              inCart > 0 ? `. ${inCart} en tu pedido.` : ""
            }`}
            className="relative flex min-h-11 shrink-0 items-center justify-center gap-1 rounded-full border-2 border-blue bg-paper pr-4 pl-3 text-sm font-extrabold text-blue-ink transition-colors hover:bg-blue-deep hover:text-paper"
          >
            {/* The glyph carries the meaning at a glance; the word disambiguates.
                Both are aria-hidden — the button already has a full label. */}
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="size-4 shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
            >
              <path d="M12 5v14M5 12h14" />
            </svg>
            <span aria-hidden="true">Agregar</span>

            {inCart > 0 && (
              <span
                aria-hidden="true"
                className="absolute -top-2 -right-1 grid h-5 min-w-5 place-items-center rounded-full bg-amber px-1 text-[0.7rem] font-extrabold text-ink"
              >
                {inCart}
              </span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
