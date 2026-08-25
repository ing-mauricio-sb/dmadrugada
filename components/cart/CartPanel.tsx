"use client";

import Image from "next/image";
import Link from "next/link";
import { useCart } from "@/lib/cart/store";
import {
  describeSelections,
  formatPrice,
  lineTotal,
} from "@/lib/catalog/pricing";
import { productById } from "@/lib/catalog/local-catalog";
import { useCanSubmit } from "./use-can-submit";

/**
 * Persistent order summary, desktop only.
 *
 * Replaces the floating pill above `lg`, where a bar hovering over a 512px
 * column inside 1440px of screen reads as debris. It never coexists with
 * CartBar — the two swap by CSS alone (`lg:hidden` / `hidden lg:block`), so
 * there is no media-query state in JS that could drift out of sync with the
 * stylesheet, and no risk of two CTAs in the tab order at once.
 *
 * Editable by design: on desktop this panel IS the order — quantity steppers
 * and removal live here, and /carrito redirects to /checkout above `lg`. The
 * CTA therefore skips the review page and goes straight to checkout.
 */
export function CartPanel() {
  const { lines, count, subtotal, hydrated, setQty, remove } = useCart();
  const canSubmit = useCanSubmit();

  return (
    <aside
      id="cart-panel"
      aria-label="Resumen de tu pedido"
      className="hidden lg:block"
    >
      {/* Rendered even when empty. If it appeared only once something was in
          the cart, adding the first item would resize the grid and shift the
          whole catalogue sideways.

          The offset clears the sticky category nav (~62px) plus a gap, so the
          panel travels with the scroll and reads as a floating card rather than
          an extension of the header. The max-height accounts for that offset,
          and the line list scrolls inside when the order gets long. */}
      <div className="sticky top-20 mt-6 flex max-h-[calc(100dvh-6.5rem)] flex-col rounded-2xl border-2 border-hair bg-paper shadow-[0_2px_12px_rgba(7,33,66,0.06)]">
        <h2 className="flex items-center justify-between gap-2 border-b-2 border-hair px-5 py-4 font-display text-lg font-extrabold text-ink">
          Tu pedido
          {hydrated && count > 0 && (
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-amber text-sm font-extrabold text-ink">
              {count}
            </span>
          )}
        </h2>

        {!hydrated || count === 0 ? (
          <div className="px-5 py-8 text-center">
            <Image
              src="/mascota.png"
              alt=""
              width={88}
              height={88}
              className="mx-auto"
            />
            <p className="mt-3 font-bold text-ink">Aún no eliges nada</p>
            <p className="mt-1 text-sm text-muted">
              Toca un plato del menú para empezar.
            </p>
          </div>
        ) : (
          <>
            <ul className="divide-y-2 divide-hair overflow-y-auto px-5">
              {lines.map((line, i) => {
                const product = productById(line.productId);
                const name = product?.name ?? "Producto no disponible";
                const options = product
                  ? describeSelections(product, line.selections)
                  : "";
                return (
                  // 1-based, same "posición" contract as CartScreen.
                  <li key={line.key} data-cart-index={i + 1} className="py-3 text-sm">
                    <div className="flex justify-between gap-3">
                      <span className="font-bold text-ink">{name}</span>
                      <span className="shrink-0 font-bold text-ink">
                        {formatPrice(lineTotal(line))}
                      </span>
                    </div>
                    {options && (
                      <p className="mt-0.5 text-muted">↳ {options}</p>
                    )}
                    {line.note && (
                      <p className="mt-0.5 text-muted">
                        <span aria-hidden="true">📝</span> {line.note}
                      </p>
                    )}

                    {/* Editable here too: on desktop this panel is the order,
                        and bouncing to /carrito just to change a quantity is a
                        round trip the layout no longer needs. */}
                    <div className="mt-2 flex items-center gap-2">
                      <div className="flex items-center gap-1 rounded-full border-2 border-hair p-0.5">
                        <button
                          type="button"
                          onClick={() => setQty(line.key, line.qty - 1)}
                          aria-label={`Quitar una unidad de ${name}`}
                          className="grid size-9 place-items-center rounded-full text-lg leading-none font-bold text-blue-ink"
                        >
                          <span aria-hidden="true">−</span>
                        </button>
                        <span className="min-w-5 text-center font-display font-extrabold text-ink">
                          {line.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => setQty(line.key, line.qty + 1)}
                          aria-label={`Agregar una unidad de ${name}`}
                          className="grid size-9 place-items-center rounded-full text-lg leading-none font-bold text-blue-ink"
                        >
                          <span aria-hidden="true">+</span>
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => remove(line.key)}
                        aria-label={`Quitar ${name} del pedido`}
                        className="min-h-9 rounded-full px-2 text-xs font-bold text-muted underline"
                      >
                        Quitar
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>

            <div className="border-t-2 border-hair p-5">
              <div className="mb-3 flex items-center justify-between">
                <span className="font-bold text-muted">Subtotal</span>
                <span className="font-display text-lg font-extrabold">
                  {formatPrice(subtotal)}
                </span>
              </div>
              <Link
                id="cart-panel-cta"
                href="/checkout"
                className="flex h-12 items-center justify-center rounded-full bg-blue-deep font-extrabold text-paper"
              >
                {canSubmit ? "Ir a pagar" : "Ver pedido"}
              </Link>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
