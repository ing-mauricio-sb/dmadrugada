"use client";

import Link from "next/link";
import { useCart } from "@/lib/cart/store";
import { formatPrice } from "@/lib/catalog/pricing";
import { useCanSubmit } from "./use-can-submit";

/**
 * Sticky cart bar.
 *
 * This replaces v1's floating WhatsApp button, which sent a generic message and
 * silently discarded whatever was in the cart. There is exactly one way to
 * order now, and it always carries the cart with it.
 */
export function CartBar() {
  const { count, subtotal, hydrated } = useCart();
  const canSubmit = useCanSubmit();

  if (!hydrated || count === 0) return null;

  // Hidden from `lg`, where CartPanel takes over. The swap is pure CSS so the
  // two can never both be in the tab order.
  //
  // A plain <div>, not a <footer>: a <footer> outside main is a `contentinfo`
  // landmark, and the page already has the real one (SiteFooter). Two of them
  // is a duplicate-landmark violation, and screen-reader users navigating by
  // landmark would land on a floating button expecting the page footer.
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:hidden">
      <Link
        id="cart-bar"
        href="/carrito"
        className="pointer-events-auto mx-auto flex h-14 max-w-lg items-center justify-between gap-3 rounded-full bg-blue-deep px-5 text-paper shadow-[0_6px_20px_rgba(7,33,66,0.25)] sm:max-w-xl"
      >
        <span className="grid size-8 place-items-center rounded-full bg-amber font-extrabold text-ink">
          {count}
        </span>
        <span className="font-display text-base font-extrabold">
          {canSubmit ? "Ver pedido" : "Armar pedido"}
        </span>
        <span className="font-display text-base font-extrabold">
          {formatPrice(subtotal)}
        </span>
      </Link>
    </div>
  );
}
