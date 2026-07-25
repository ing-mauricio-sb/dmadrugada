"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Product, SelectedOption } from "@/lib/catalog/types";
import {
  defaultSelections,
  formatPrice,
  unitPrice,
  validateSelections,
} from "@/lib/catalog/pricing";
import { lockBodyScroll, unlockBodyScroll } from "@/lib/scroll-lock";
import { useCart } from "@/lib/cart/store";
import { ProductImage } from "@/components/menu/ProductImage";
import { ModifierGroupField } from "./ModifierGroupField";

type Props = {
  product: Product | null;
  onClose: () => void;
};

/**
 * Full-screen product sheet.
 *
 * Uses the native <dialog> with showModal(): that gives us the top layer, a
 * real ::backdrop, focus containment and `inert` on the rest of the page for
 * free. Setting the `open` attribute instead would render it without modality.
 */
export function ProductSheet({ product, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (product && !dialog.open) {
      // Lock first: pinning the body with position:fixed shifts its children,
      // and the dialog is one of them. Doing it after showModal() leaves the
      // dialog scrolled by exactly the page's scrollY.
      lockBodyScroll();
      dialog.showModal();
      dialog.scrollTop = 0;
    } else if (!product && dialog.open) {
      dialog.close();
      unlockBodyScroll();
    }
  }, [product]);

  // Guarantees the lock is released if the tree unmounts while open.
  useEffect(() => () => unlockBodyScroll(), []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={product ? "sheet-title" : undefined}
      onCancel={(event) => {
        // Escape fires `cancel`; take it over so our state resets too.
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        // Clicking the backdrop (the dialog element itself) closes.
        if (event.target === dialogRef.current) onClose();
      }}
      /* Explicit full-viewport box: a <dialog> defaults to width:fit-content,
         which collapses around a `w-full` child. overflow-hidden keeps the
         dialog from becoming a scroll container — only the body scrolls. */
      className="sheet-dialog fixed inset-0 m-0 h-full max-h-none w-full max-w-none overflow-hidden border-0 bg-transparent p-0 backdrop:bg-ink/60"
    >
      {/* Keyed by product id so every open mounts fresh state. Resetting via an
          effect instead would trigger a cascading render on every open. */}
      {product && (
        <SheetContent key={product.id} product={product} onClose={onClose} />
      )}
    </dialog>
  );
}

function SheetContent({
  product,
  onClose,
}: {
  product: Product;
  onClose: () => void;
}) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const { add } = useCart();

  const [selections, setSelections] = useState<SelectedOption[]>(() =>
    defaultSelections(product),
  );
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState("");
  // Errors only appear after the user tries to add — never while exploring.
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Focus the title rather than the first control: VoiceOver then reads the
  // product name before dropping the user into a list of options.
  // preventScroll is required — without it the browser scrolls the dialog to
  // "reveal" an element that is already at the top, shifting the whole sheet.
  useEffect(() => {
    const id = requestAnimationFrame(() =>
      titleRef.current?.focus({ preventScroll: true }),
    );
    return () => cancelAnimationFrame(id);
  }, []);

  const total = useMemo(
    () => unitPrice(product, selections) * qty,
    [product, selections, qty],
  );

  function handleAdd() {
    const found = validateSelections(product, selections);

    if (found.length > 0) {
      const map: Record<string, string> = {};
      for (const e of found) map[e.groupId] = e.message;
      setErrors(map);

      // The offending group is usually off-screen. Scrolling to it and moving
      // focus there is the whole point — a greyed-out button would say neither
      // what is missing nor where it is.
      const first = bodyRef.current?.querySelector<HTMLElement>(
        `[data-group="${found[0].groupId}"]`,
      );
      first?.scrollIntoView({ behavior: "smooth", block: "center" });
      first
        ?.querySelector<HTMLInputElement>("input")
        ?.focus({ preventScroll: true });
      return;
    }

    add({ product, selections, qty, note });
    onClose();
  }

  return (
    /* 3-row grid: header and footer are fixed, only the middle scrolls.
       This sidesteps most iOS bugs with position:fixed + keyboard. */
    <div className="sheet-shell animate-sheet-up grid w-full grid-rows-[auto_minmax(0,1fr)_auto] bg-paper sm:w-[34rem] sm:rounded-t-3xl lg:rounded-3xl">
      <header className="flex items-start gap-3 border-b-2 border-hair px-4 pt-4 pb-3">
        <ProductImage
          product={product}
          className="size-20 shrink-0 sm:size-24"
          sizes="(max-width: 640px) 80px, 96px"
          glyphClass="text-4xl"
        />
        <div className="min-w-0 flex-1">
          <h2
            id="sheet-title"
            ref={titleRef}
            tabIndex={-1}
            className="font-display text-2xl font-extrabold text-ink outline-none lg:text-3xl"
          >
            {product.name}
          </h2>
          <p className="mt-1 text-sm text-muted">{product.desc}</p>
          <p className="mt-1 font-display text-lg font-bold text-blue-ink">
            {formatPrice(product.basePrice)}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="grid size-11 shrink-0 place-items-center rounded-full bg-hair text-xl font-bold text-ink"
        >
          <span aria-hidden="true">✕</span>
        </button>
      </header>

      <div
        ref={bodyRef}
        className="space-y-6 overflow-y-auto overscroll-contain px-4 py-5"
      >
        {product.groups?.map((group, i) => (
          <ModifierGroupField
            key={group.id}
            group={group}
            index={i + 1}
            selections={selections}
            onChange={(next) => {
              setSelections(next);
              // Clear this group's error as soon as the user engages with it.
              setErrors((prev) => {
                if (!prev[group.id]) return prev;
                const rest = { ...prev };
                delete rest[group.id];
                return rest;
              });
            }}
            error={errors[group.id]}
          />
        ))}

        <div>
          <label
            htmlFor="sheet-note"
            className="mb-2 block font-display text-lg font-bold text-ink"
          >
            Nota para la cocina
          </label>
          <textarea
            id="sheet-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            maxLength={200}
            placeholder="Ej: sin cebolla, bien tostado…"
            className="w-full rounded-2xl border-2 border-hair px-3 py-2 outline-none focus:border-blue"
          />
        </div>
      </div>

      {/* Sticky action row. The safe-area padding keeps the button clear of
          the iPhone home indicator. */}
      <footer className="flex items-center gap-3 border-t-2 border-hair px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        <div className="flex items-center gap-1 rounded-full border-2 border-hair p-1">
          <button
            type="button"
            onClick={() => setQty((q) => Math.max(1, q - 1))}
            disabled={qty <= 1}
            aria-label={`Quitar una unidad de ${product.name}`}
            className="grid size-11 place-items-center rounded-full text-xl font-bold text-blue-ink disabled:opacity-30"
          >
            <span aria-hidden="true">−</span>
          </button>
          <span
            aria-label={`Cantidad: ${qty}`}
            className="min-w-6 text-center font-display text-lg font-extrabold"
          >
            {qty}
          </span>
          <button
            type="button"
            onClick={() => setQty((q) => Math.min(20, q + 1))}
            aria-label={`Agregar una unidad de ${product.name}`}
            className="grid size-11 place-items-center rounded-full text-xl font-bold text-blue-ink"
          >
            <span aria-hidden="true">+</span>
          </button>
        </div>

        {/* Never rendered disabled: tapping it is how the user discovers what
            is missing, and it scrolls them straight to it. */}
        <button
          type="button"
          onClick={handleAdd}
          className="h-12 flex-1 rounded-full bg-blue-deep px-4 text-base font-extrabold text-paper"
        >
          <output aria-live="polite" aria-atomic="true">
            Agregar · {formatPrice(total)}
          </output>
        </button>
      </footer>
    </div>
  );
}
