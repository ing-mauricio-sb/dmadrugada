import type { CartLine, Product, SelectedOption } from "@/lib/catalog/types";
import { openStateAt, orderingPolicy } from "@/lib/hours";
import { routeFromPathname } from "../routes";
import type { VoiceContext } from "../targets";

/**
 * Everything the tool handlers may touch. VoiceProvider rebuilds this on
 * EVERY render (dependency-less effect), so each invoke sees the live cart
 * functions — never a stale closure.
 */
export type HandlerDeps = {
  lines: CartLine[];
  /** Units in the cart (the store's `count`). */
  count: number;
  subtotal: number;
  add: (input: {
    product: Product;
    selections: SelectedOption[];
    qty: number;
    note?: string;
  }) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  isDesktop: boolean;
  navigate: (path: string) => void;
  /** Surfaces the WhatsApp hand-off button in the transcript panel. */
  onEscalate: (waUrl: string) => void;
};

/**
 * Guards evaluate against the CLOCK AT INVOKE TIME — never a React state
 * snapshot. A call can cross the 9 PM opening: the answer must flip with it.
 */
export function buildVoiceContext(deps: HandlerDeps): VoiceContext {
  const state = openStateAt(new Date());
  const policy = orderingPolicy(state);
  return {
    route: routeFromPathname(window.location.pathname),
    cartCount: deps.count,
    canSubmit: policy.canSubmit,
    isOpen: state.isOpen,
    minutesUntilChange: state.minutesUntilChange,
    isDesktop: deps.isDesktop,
  };
}
