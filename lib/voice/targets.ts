import { MENU } from "@/lib/catalog/local-catalog";
import { resolveProduct } from "./product-lookup";
import type { Route } from "./routes";
import { speakDuration } from "./speech";

/**
 * The target registry — the security boundary of the UI-control layer.
 *
 * ONE closed semantic identifier → one selector. Never the reverse. The LLM
 * sends "boton_confirmar"; it can never send a CSS selector. The two
 * parameterised targets (producto, categoria) accept a string from the model
 * and therefore carry triple defence: validated against the catalog, escaped
 * with a CSS-identifier escaper, and resolved via `data-*` attributes only.
 *
 * Pure module: no React, no `document`, so the whole table is testable under
 * `node --test`. The DOM work (painting, waiting, navigating) lives in
 * `highlight.ts` and the handlers.
 */

export type BlockReason = "carrito_vacio" | "local_cerrado";

export type GuardResult = { motivo: BlockReason; dato?: string } | null;

/** Everything a guard is allowed to know. Handlers build this per invoke. */
export type VoiceContext = {
  route: Route | null;
  cartCount: number;
  /** From `orderingPolicy().canSubmit` — the same gate the real CTAs use. */
  canSubmit: boolean;
  isOpen: boolean;
  minutesUntilChange: number;
  isDesktop: boolean;
};

export type TargetSpec = {
  /** Screen where the target lives. "any" = resolvable from the current one. */
  route: Route | "any";
  /** For route "any": where to navigate if nothing matches on this screen. */
  resolveRoute?: (ctx: VoiceContext) => Route;
  /**
   * Builds a safe selector, or null when the argument is invalid. `esc` is
   * injected because `CSS.escape` does not exist under Node — the browser
   * passes the real one, tests pass a pure fallback.
   */
  selector?: (arg: string | undefined, esc: (s: string) => string) => string | null;
  /** Static candidates (mobile/desktop twins): first VISIBLE one wins. */
  candidates?: string[];
  /** After matching, climb to this ancestor (e.g. the payment fieldset). */
  closest?: string;
  /** Which argument the selector needs, validated against a closed set. */
  needs?: "product" | "category";
  /** Business precondition. Returns a reason or null. Blocked = NO navigation. */
  guard?: (ctx: VoiceContext) => GuardResult;
  /** Human label for "no está en pantalla" copy. */
  label: string;
};

/**
 * Pure CSS-identifier escaper for non-browser contexts. Ids are already
 * validated against the catalog before this runs — escaping is belt and
 * braces, not the primary defence.
 */
export function cssEscapeFallback(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]/g, (ch) => "\\" + ch);
}

const CATEGORY_IDS = new Set(MENU.categories.map((c) => c.id));

const cartGuard = (ctx: VoiceContext): GuardResult =>
  ctx.cartCount === 0 ? { motivo: "carrito_vacio" } : null;

/** Cart must have items AND the kitchen must be taking orders. */
const submitGuard = (ctx: VoiceContext): GuardResult => {
  if (ctx.cartCount === 0) return { motivo: "carrito_vacio" };
  if (!ctx.canSubmit) {
    return {
      motivo: "local_cerrado",
      // `dato` gets spoken verbatim by the agent — spoken duration, not "2 h".
      dato: `abre en ${speakDuration(ctx.minutesUntilChange)}`,
    };
  }
  return null;
};

export const TARGETS = {
  menu: {
    route: "menu",
    candidates: ["main"],
    label: "la carta",
  },
  categoria: {
    route: "menu",
    needs: "category",
    selector: (arg) =>
      arg !== undefined && CATEGORY_IDS.has(arg) ? `#cat-${arg}` : null,
    label: "esa categoría",
  },
  producto: {
    route: "menu",
    needs: "product",
    // resolveProduct accepts id or spoken name, but the selector is ALWAYS
    // built from the catalog's own id — the model's string never reaches the
    // DOM, only the validated entity it resolved to.
    selector: (arg, esc) => {
      const product = resolveProduct(arg);
      return product ? `[data-product-id="${esc(product.id)}"]` : null;
    },
    label: "ese plato",
  },
  buscador: {
    route: "menu",
    candidates: ["#menu-search-mobile", "#menu-search-desktop"],
    label: "el buscador",
  },
  pedido: {
    // On desktop the order lives in the side panel (menu) or checkout; on
    // mobile it is its own screen. /carrito and /checkout redirect each other
    // by breakpoint — a selector cannot know that, context can (doc 05 §3.2).
    route: "any",
    resolveRoute: (ctx) => (ctx.isDesktop ? "checkout" : "carrito"),
    guard: cartGuard,
    candidates: ["#cart-panel", "#cart-bar", "main"],
    label: "tu pedido",
  },
  boton_continuar: {
    route: "any",
    resolveRoute: (ctx) => (ctx.isDesktop ? "menu" : "carrito"),
    guard: submitGuard,
    candidates: ["#cart-continue", "#cart-panel-cta"],
    label: "el botón para continuar",
  },
  pantalla_pago: {
    route: "checkout",
    guard: cartGuard, // CheckoutScreen itself redirects an empty cart away
    candidates: ["main", "#name"],
    label: "la pantalla de pago",
  },
  campo_nombre: {
    route: "checkout",
    guard: cartGuard,
    candidates: ["#name"],
    label: "el campo del nombre",
  },
  campo_celular: {
    route: "checkout",
    guard: cartGuard,
    candidates: ["#phone"],
    label: "el campo del celular",
  },
  campo_distrito: {
    route: "checkout",
    guard: cartGuard,
    candidates: ["#zoneId"],
    label: "el selector de distrito",
  },
  campo_direccion: {
    route: "checkout",
    guard: cartGuard,
    candidates: ["#address"],
    label: "el campo de la dirección",
  },
  campo_referencia: {
    route: "checkout",
    guard: cartGuard,
    candidates: ["#reference"],
    label: "el campo de referencia",
  },
  metodos_pago: {
    route: "checkout",
    guard: cartGuard,
    candidates: ['input[name="payment"]'],
    closest: "fieldset",
    label: "los métodos de pago",
  },
  boton_confirmar: {
    route: "checkout",
    guard: submitGuard, // while closed the submit is replaced by a notice
    candidates: ["#checkout-submit-mobile", "#checkout-submit-desktop"],
    label: "el botón de confirmar",
  },
  total: {
    route: "checkout",
    guard: cartGuard,
    candidates: ["#checkout-total-mobile", "#checkout-total-desktop"],
    label: "el total",
  },
  horarios: {
    route: "menu",
    candidates: ["#hours-info"],
    label: "el horario",
  },
  cuenta: {
    route: "cuenta",
    candidates: ["main"],
    label: "tu cuenta",
  },
  whatsapp: {
    // Only exists on the confirmation screen, which is not navigable without
    // an order ref — the resolver degrades to "no_esta_en_pantalla" elsewhere.
    route: "confirmacion",
    candidates: ["#wa-handoff"],
    label: "el botón de WhatsApp",
  },
} satisfies Record<string, TargetSpec>;

/** Single source of truth: the tool schema enum derives from these keys. */
export type TargetId = keyof typeof TARGETS;

export const TARGET_IDS = Object.keys(TARGETS) as TargetId[];

export function isTargetId(value: string): value is TargetId {
  return Object.prototype.hasOwnProperty.call(TARGETS, value);
}
