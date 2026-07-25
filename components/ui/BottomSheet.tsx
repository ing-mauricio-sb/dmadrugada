"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { lockBodyScroll, unlockBodyScroll } from "@/lib/scroll-lock";

type Props = {
  open: boolean;
  onClose: () => void;
  /** Rendered as the sheet's heading and used as its accessible name. */
  title: string;
  children: ReactNode;
  /** Element to restore focus to on close — usually the button that opened it. */
  returnFocusTo?: React.RefObject<HTMLElement | null>;
};

/**
 * A modal sheet that slides up from the bottom edge.
 *
 * Built on the native `<dialog>` + `showModal()` so the top layer, `::backdrop`,
 * focus containment, `inert` on the rest of the page and Escape all come from
 * the platform rather than being reimplemented.
 *
 * Two details are load-bearing and easy to get wrong:
 *
 * 1. **Lock the body scroll BEFORE `showModal()`.** Pinning the body with
 *    `position: fixed` shifts its children, and the dialog is one of them —
 *    doing it after leaves the sheet offset by exactly the page's scrollY.
 * 2. **Never put a display utility on the `<dialog>` itself.** It would
 *    override the UA's `display: none` for closed dialogs, leaving an invisible
 *    full-viewport element swallowing every click. Positioning lives in
 *    `.bottom-sheet[open]` in globals.css instead.
 */
export function BottomSheet({
  open,
  onClose,
  title,
  children,
  returnFocusTo,
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  // Derived from React rather than from the title text: a heading like
  // "¿Vaciar el pedido?" would put punctuation into an id, and two sheets
  // sharing a title would collide.
  const titleId = useId();
  // Remembering who opened the sheet beats naming a fixed element: the same
  // sheet can be triggered from different buttons per breakpoint, and focus
  // must return to the one the user actually pressed.
  const openerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    let frame: number | undefined;

    if (open && !dialog.open) {
      openerRef.current = document.activeElement as HTMLElement | null;
      lockBodyScroll();
      dialog.showModal();
      dialog.scrollTop = 0;
      // Focus the title, not the first control: a screen reader then announces
      // what this sheet is before dropping the user into its options.
      frame = requestAnimationFrame(() =>
        titleRef.current?.focus({ preventScroll: true }),
      );
    } else if (!open && dialog.open) {
      dialog.close();
      unlockBodyScroll();
      const target = returnFocusTo?.current ?? openerRef.current;
      // Skip if the opener is gone or hidden at this breakpoint — focusing an
      // invisible element strands the keyboard user.
      if (target?.isConnected && target.offsetParent !== null) {
        target.focus({ preventScroll: true });
      }
    }

    return () => {
      if (frame !== undefined) cancelAnimationFrame(frame);
    };
  }, [open, returnFocusTo]);

  // Releases the lock if the tree unmounts while the sheet is open.
  useEffect(
    () => () => {
      if (dialogRef.current?.open) {
        dialogRef.current.close();
        unlockBodyScroll();
      }
    },
    [],
  );

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
      className="bottom-sheet fixed inset-0 m-0 h-full max-h-none w-full max-w-none overflow-hidden border-0 bg-transparent p-0 backdrop:bg-ink/60"
    >
      <div className="animate-slide-up grid max-h-[85dvh] w-full max-w-lg grid-rows-[auto_minmax(0,1fr)] rounded-t-3xl bg-paper shadow-[0_-8px_30px_rgba(7,33,66,0.18)] sm:mx-auto">
        <div className="px-4 pt-2 pb-3">
          <div
            aria-hidden="true"
            className="mx-auto mb-3 h-1 w-10 rounded-full bg-hair"
          />
          <h2
            id={titleId}
            ref={titleRef}
            tabIndex={-1}
            className="font-display text-lg font-extrabold text-ink outline-none"
          >
            {title}
          </h2>
        </div>

        <div className="overflow-y-auto overscroll-contain px-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          {children}
        </div>
      </div>
    </dialog>
  );
}
