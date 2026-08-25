"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useCart } from "@/lib/cart/store";
import {
  describeSelections,
  formatPrice,
  lineTotal,
} from "@/lib/catalog/pricing";
import { productById } from "@/lib/catalog/local-catalog";
import { openStateAt, orderingPolicy, type OrderingPolicy } from "@/lib/hours";
import { useIsDesktop } from "@/lib/use-is-desktop";
import { CONTAINER } from "@/lib/layout";
import { ProductImage } from "@/components/menu/ProductImage";
import { BottomSheet } from "@/components/ui/BottomSheet";

export function CartScreen() {
  const router = useRouter();
  const { lines, subtotal, hydrated, setQty, remove, clear } =
    useCart();
  const isDesktop = useIsDesktop();
  // Starts null, not computed. Client components are prerendered on the
  // server, so seeding this from `new Date()` would evaluate against the
  // server's clock during SSR and the device's clock on hydration — a
  // guaranteed mismatch for most of the day. Same pattern as OpenBadge.
  const [policy, setPolicy] = useState<OrderingPolicy | null>(null);
  const [confirmingClear, setConfirmingClear] = useState(false);
  const mobileClearButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const update = () => setPolicy(orderingPolicy(openStateAt(new Date())));
    update();
    const id = setInterval(update, 60_000);
    return () => clearInterval(id);
  }, []);

  // Above `lg` this page is redundant: CartPanel already shows and edits the
  // order next to the catalogue, so a detour here just adds a tap. The empty
  // cart is exempt — an empty checkout would bounce straight back, and this
  // state explains why there is nothing to review.
  useEffect(() => {
    if (hydrated && isDesktop && lines.length > 0) {
      router.replace("/checkout");
    }
  }, [hydrated, isDesktop, lines.length, router]);

  if (!hydrated) {
    return (
      <main className="mx-auto w-full max-w-lg px-4 py-10">
        <p className="text-muted">Cargando tu pedido…</p>
      </main>
    );
  }

  // The effect above owns the navigation; while it fires, render the same
  // quiet placeholder as the loading state rather than a frame of the mobile
  // layout stretched across a desktop viewport.
  if (isDesktop && lines.length > 0) {
    return (
      <main className="mx-auto w-full max-w-lg px-4 py-10">
        <p className="text-muted">Llevándote al pago…</p>
      </main>
    );
  }

  if (lines.length === 0) {
    return (
      <main className="mx-auto w-full max-w-lg px-4 py-16 text-center">
        <Image
          src="/mascota.png"
          alt=""
          width={120}
          height={120}
          className="mx-auto"
        />
        <h1 className="mt-4 font-display text-2xl font-extrabold">
          Tu pedido está vacío
        </h1>
        <p className="mt-2 text-muted">
          Agrega algo del menú y aparecerá aquí.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex h-12 items-center rounded-full bg-blue-deep px-6 font-extrabold text-paper"
        >
          Ver el menú
        </Link>
      </main>
    );
  }

  return (
    // `w-full` is load-bearing: <body> is a flex column, and there `mx-auto`
    // shrinks a child to its content width instead of centring a full-width
    // block. Without it the page renders as a narrow strip pushed off-centre.
    <main className={`${CONTAINER} flex min-h-dvh flex-col`}>
      <div className="flex items-center gap-3 px-4 py-4">
        <Link
          href="/"
          aria-label="Volver al menú"
          className="grid size-11 place-items-center rounded-full border-2 border-hair text-blue-ink"
        >
          <span aria-hidden="true">←</span>
        </Link>
        <h1 className="min-w-0 flex-1 font-display text-2xl font-extrabold">
          Tu pedido
        </h1>

        <button
          ref={mobileClearButtonRef}
          type="button"
          onClick={() => setConfirmingClear(true)}
          aria-label="Vaciar pedido"
          aria-haspopup="dialog"
          aria-expanded={confirmingClear}
          className="grid size-11 shrink-0 place-items-center rounded-full border-2 border-hair text-danger lg:hidden"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M3 6h18" />
            <path d="M8 6V4h8v2" />
            <path d="M19 6l-1 14H6L5 6" />
            <path d="M10 11v5M14 11v5" />
          </svg>
        </button>
      </div>

      {/* Emptying the order is the one destructive action on this screen, so it
          gets a real modal rather than an inline strip that is easy to hit by
          accident. Same sheet as the category list, so the gesture is learned
          once. */}
      <BottomSheet
        open={confirmingClear}
        onClose={() => setConfirmingClear(false)}
        title="¿Vaciar el pedido?"
        returnFocusTo={mobileClearButtonRef}
      >
        <p className="text-muted">
          Se quitarán {lines.length}{" "}
          {lines.length === 1 ? "producto" : "productos"} de tu pedido. Esta
          acción no se puede deshacer.
        </p>

        <div className="mt-5 grid gap-2 pb-2">
          <button
            type="button"
            onClick={() => {
              clear();
              setConfirmingClear(false);
            }}
            className="h-12 rounded-full bg-danger font-extrabold text-paper"
          >
            Sí, vaciar pedido
          </button>
          <button
            type="button"
            onClick={() => setConfirmingClear(false)}
            className="h-12 rounded-full border-2 border-hair font-bold text-ink"
          >
            Cancelar
          </button>
        </div>
      </BottomSheet>

      <ul className="space-y-3 px-4">
        {lines.map((line, i) => {
          const product = productById(line.productId);
          const options = product
            ? describeSelections(product, line.selections)
            : "";

          return (
            // data-cart-index is 1-based: it is the "posición" the voice
            // assistant speaks and receives in change_cart_line.
            <li
              key={line.key}
              data-cart-index={i + 1}
              className="rounded-2xl border-2 border-hair bg-paper p-3"
            >
              <div className="flex items-start gap-3">
                {product && (
                  <ProductImage
                    product={product}
                    className="size-16 shrink-0"
                    sizes="64px"
                    glyphClass="text-2xl"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <h2 className="font-display font-bold text-ink">
                    {product?.name ?? "Producto no disponible"}
                  </h2>
                  {options && (
                    <p className="mt-0.5 text-sm text-muted">↳ {options}</p>
                  )}
                  {line.note && (
                    <p className="mt-0.5 text-sm text-muted">
                      <span aria-hidden="true">📝</span> {line.note}
                    </p>
                  )}
                </div>
                <span className="shrink-0 font-display font-bold text-ink">
                  {formatPrice(lineTotal(line))}
                </span>
              </div>

              <div className="mt-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-1 rounded-full border-2 border-hair p-1">
                  <button
                    type="button"
                    onClick={() => setQty(line.key, line.qty - 1)}
                    aria-label={`Quitar una unidad de ${product?.name ?? "este producto"}`}
                    className="grid size-10 place-items-center rounded-full text-xl font-bold text-blue-ink transition hover:bg-sky active:scale-90"
                  >
                    <span aria-hidden="true">−</span>
                  </button>
                  <span className="min-w-6 text-center font-display font-extrabold">
                    {line.qty}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQty(line.key, line.qty + 1)}
                    aria-label={`Agregar una unidad de ${product?.name ?? "este producto"}`}
                    className="grid size-10 place-items-center rounded-full text-xl font-bold text-blue-ink transition hover:bg-sky active:scale-90"
                  >
                    <span aria-hidden="true">+</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => remove(line.key)}
                  className="min-h-11 rounded-full px-3 text-sm font-bold text-muted underline"
                >
                  Quitar
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      {/* Desktop entry point to the same sheet. One confirmation flow for both
          breakpoints — two would mean two states to keep in sync. */}
      <div className="hidden px-4 py-4 lg:block">
        <button
          type="button"
          onClick={() => setConfirmingClear(true)}
          className="min-h-11 text-sm font-bold text-muted underline"
        >
          Vaciar pedido
        </button>
      </div>

      {/* Sticky, not fixed: it occupies real space in the flow, so no
          hardcoded padding has to guess its height. The previous `pb-40`
          reserved 160px for a bar that measures 182px and covered content. */}
      <div className="sticky bottom-0 mt-auto border-t-2 border-hair bg-paper px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="font-bold text-muted">Subtotal</span>
            <span className="font-display text-lg font-extrabold">
              {formatPrice(subtotal)}
            </span>
          </div>
          <p className="mb-2 text-xs text-muted">
            El envío se calcula en el siguiente paso, según tu zona.
          </p>

          {/* Until the clock is known, show the neutral action rather than
              guessing — a wrong guess would flip the button after hydration. */}
          {policy === null || policy.canSubmit ? (
            <Link
              id="cart-continue"
              href="/checkout"
              className="flex h-12 items-center justify-center rounded-full bg-blue-deep font-extrabold text-paper"
            >
              Continuar
            </Link>
          ) : (
            <div>
              <p className="mb-2 text-sm font-bold text-ink">{policy.notice}</p>
              <span className="flex h-12 items-center justify-center rounded-full bg-hair font-extrabold text-ink">
                {policy.ctaLabel}
              </span>
            </div>
          )}
        </div>
      </div>

    </main>
  );
}
