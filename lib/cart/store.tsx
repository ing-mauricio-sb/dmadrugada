"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { CartLine, Product, SelectedOption } from "@/lib/catalog/types";
import { cartSubtotal, unitPrice } from "@/lib/catalog/pricing";
import { lineKey } from "@/lib/catalog/line-key";
import { productById } from "@/lib/catalog/local-catalog";
import { LIMITS } from "@/lib/limits";
import { useToast } from "@/components/ui/Toast";
import { clearStoredCart, loadCart, saveCart } from "./persistence";

type AddInput = {
  product: Product;
  selections: SelectedOption[];
  qty: number;
  note?: string;
};

type CartContextValue = {
  lines: CartLine[];
  count: number;
  subtotal: number;
  /** False until localStorage has been read — guards against SSR mismatch. */
  hydrated: boolean;
  add: (input: AddInput) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  /** Empties the cart with no toast — for after a successful order, where the
      confirmation screen is the feedback and "Pedido vaciado" would read as
      if something had gone wrong. */
  reset: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

/** Product name for feedback copy; falls back if the catalog changed under us. */
function nameOf(productId: string): string {
  return productById(productId)?.name ?? "El producto";
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [hydrated, setHydrated] = useState(false);
  // Toasts double as the live region, so the store speaks through them rather
  // than keeping a parallel announcement string.
  const { showToast } = useToast();

  // Deferred one tick so hydrating from storage never triggers a synchronous
  // cascading render, and so the server and first client render agree.
  useEffect(() => {
    const id = setTimeout(() => {
      setLines(loadCart());
      setHydrated(true);
    }, 0);
    return () => clearTimeout(id);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveCart(lines);
  }, [lines, hydrated]);

  // iOS can kill the tab while the user is away in the Yape app without firing
  // any teardown event, so flush on the last moment we are guaranteed to see.
  useEffect(() => {
    if (!hydrated) return;
    const flush = () => saveCart(lines);
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", flush);
    };
  }, [lines, hydrated]);

  // Two tabs each hold their own copy and each write overwrites the whole key,
  // so without this the last writer silently wins. `storage` fires only in the
  // *other* tabs, which is exactly the ones that need to catch up.
  useEffect(() => {
    if (!hydrated) return;
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === "dmadrugada-cart-v2") {
        setLines(loadCart());
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [hydrated]);

  const add = useCallback(
    ({ product, selections, qty, note }: AddInput) => {
      const key = lineKey(product.id, selections, note);
      const price = unitPrice(product, selections);

      setLines((prev) => {
        const index = prev.findIndex((l) => l.key === key);
        if (index >= 0) {
          // Same product, same options, same note → one line, higher quantity.
          const next = [...prev];
          next[index] = {
            ...next[index],
            // Capped here so the UI can never build a cart the server rejects.
            qty: Math.min(next[index].qty + qty, LIMITS.MAX_LINE_QTY),
          };
          return next;
        }
        if (prev.length >= LIMITS.MAX_CART_LINES) return prev;
        return [
          ...prev,
          {
            key,
            productId: product.id,
            qty,
            selections,
            note: note?.trim() || undefined,
            unitPrice: price,
          },
        ];
      });

      showToast(
        qty === 1
          ? `${product.name} agregado`
          : `${qty}× ${product.name} agregados`,
      );
    },
    [showToast],
  );

  // Feedback is raised OUTSIDE the state updater. An updater must be pure —
  // React StrictMode runs it twice to surface exactly this kind of side
  // effect, which showed up as every removal firing two identical toasts.
  const setQty = useCallback(
    (key: string, qty: number) => {
      const line = lines.find((l) => l.key === key);
      if (!line) return;

      if (qty <= 0) {
        // Dropping to zero is a removal, and it deserves the same feedback as
        // pressing "Quitar" — otherwise a line silently vanishes.
        setLines((prev) => prev.filter((l) => l.key !== key));
        showToast(`${nameOf(line.productId)} quitado del pedido`, "danger");
        return;
      }

      const capped = Math.min(qty, LIMITS.MAX_LINE_QTY);
      if (capped === line.qty) {
        // Only surfaced when the cap actually bit; otherwise the tap would
        // look broken.
        if (qty > capped) {
          showToast(`Máximo ${LIMITS.MAX_LINE_QTY} por producto`, "info");
        }
        return;
      }

      setLines((prev) =>
        prev.map((l) => (l.key === key ? { ...l, qty: capped } : l)),
      );
      // Both steppers announce themselves, mirroring what "Agregar" gets:
      // +1 as a success, −1 as neutral info. Dropping to zero takes the
      // removal path above instead, so it keeps its own danger toast.
      showToast(
        capped > line.qty
          ? `+1 ${nameOf(line.productId)} (×${capped})`
          : `-1 ${nameOf(line.productId)} (×${capped})`,
        capped > line.qty ? "success" : "info",
      );
    },
    [lines, showToast],
  );

  const remove = useCallback(
    (key: string) => {
      const line = lines.find((l) => l.key === key);
      if (!line) return;

      setLines((prev) => prev.filter((l) => l.key !== key));
      showToast(`${nameOf(line.productId)} quitado del pedido`, "danger");
    },
    [lines, showToast],
  );

  const clear = useCallback(() => {
    setLines([]);
    clearStoredCart();
    showToast("Pedido vaciado", "danger");
  }, [showToast]);

  const reset = useCallback(() => {
    setLines([]);
    clearStoredCart();
  }, []);

  const count = useMemo(
    () => lines.reduce((sum, l) => sum + l.qty, 0),
    [lines],
  );
  const subtotal = useMemo(() => cartSubtotal(lines), [lines]);

  const value = useMemo(
    () => ({ lines, count, subtotal, hydrated, add, setQty, remove, clear, reset }),
    [lines, count, subtotal, hydrated, add, setQty, remove, clear, reset],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart debe usarse dentro de <CartProvider>");
  return ctx;
}
