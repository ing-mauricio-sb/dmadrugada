import { getUiHooks, type ToolResult } from "../bridge";
import {
  cssEscape,
  firstVisible,
  openDialog,
  paintHighlight,
  waitForDialogClosed,
  waitForElement,
  waitForPathname,
} from "../highlight";
import { pathForRoute, routeFromPathname, type Route } from "../routes";
import { toolArgSchemas } from "../schemas";
import { TARGETS, isTargetId, type TargetSpec } from "../targets";
import { buildVoiceContext, type HandlerDeps } from "./types";

/**
 * The resolution algorithm (doc 05 §4). Ordering is behaviour:
 *
 *   validate → guard (blocked = NO navigation) → close any open dialog →
 *   navigate if needed → wait for the element → clear an active search and
 *   retry → paint. Every failure returns an estado; nothing here may throw —
 *   an exception would kill the live call.
 */
export async function showOnScreen(
  deps: HandlerDeps,
  rawArgs: unknown,
): Promise<ToolResult> {
  const parsed = toolArgSchemas.show_on_screen.safeParse(rawArgs);
  if (!parsed.success) return { ok: false, estado: "desconocido" };

  const { target, productId, categoryId } = parsed.data;
  if (!isTargetId(target)) return { ok: false, estado: "desconocido" };
  const spec: TargetSpec = TARGETS[target];

  const ctx = buildVoiceContext(deps);
  const startedOn: Route | null = ctx.route;

  // Parameterised targets: the model's string survives ONLY if it names a
  // real catalog entity, and it reaches the DOM CSS-escaped via data-*.
  let selectors: string[];
  if (spec.needs) {
    const arg = spec.needs === "product" ? productId : categoryId;
    const selector = spec.selector?.(arg, cssEscape) ?? null;
    if (!selector) return { ok: false, estado: "desconocido" };
    selectors = [selector];
  } else {
    selectors = spec.candidates ?? [];
  }

  // Business precondition: blocked means the agent must NOT send the user
  // there (CheckoutScreen would bounce an empty cart right back and the
  // voice would be contradicted live).
  const blocked = spec.guard?.(ctx) ?? null;
  if (blocked) {
    return {
      ok: false,
      estado: "bloqueado",
      motivo: blocked.motivo,
      dato: blocked.dato ?? "",
      pagina: startedOn ?? "",
    };
  }

  // A modal <dialog> makes the rest of the page inert AND scroll-locked:
  // highlighting behind it would be invisible and unclickable. No MVP target
  // lives inside the sheet, so any open dialog closes first.
  if (openDialog()) {
    getUiHooks().closeProductSheet?.();
    await waitForDialogClosed();
  }

  // Where does this target live? Fixed route, or "any" (try here first,
  // then fall back to the context-resolved screen).
  let destination: Route | null = spec.route === "any" ? null : spec.route;
  if (spec.route === "any") {
    const here = firstVisible(selectors);
    if (here) {
      paintHighlight(resolveClosest(here, spec));
      return { ok: true, estado: "resaltado", pagina: startedOn ?? "", que_es: spec.label };
    }
    destination = spec.resolveRoute ? spec.resolveRoute(ctx) : null;
  }

  let navigated = false;
  if (destination && destination !== startedOn) {
    const path = pathForRoute(destination);
    if (!path) {
      // e.g. the confirmation screen: not navigable without an order ref.
      return {
        ok: false,
        estado: "no_esta_en_pantalla",
        que_era: spec.label,
        alternativa: "pedido",
        pagina: startedOn ?? "",
      };
    }
    deps.navigate(path);
    if (!(await waitForPathname(path))) {
      return {
        ok: false,
        estado: "no_esta_en_pantalla",
        que_era: spec.label,
        pagina: startedOn ?? "",
      };
    }
    navigated = true;
  }

  // An active search unmounts the #cat-* sections and filtered cards
  // (MenuScreen:121). If the target isn't ALREADY visible through the filter,
  // clear the query up front — burning the full wait budget first would add
  // 1.5 s to exactly the turns where latency is the product (doc 04 §4.2).
  if ((destination ?? startedOn) === "menu") {
    const hooks = getUiHooks();
    if (hooks.getMenuQuery?.() && hooks.setMenuQuery && !firstVisible(selectors)) {
      hooks.setMenuQuery("");
    }
  }

  const element = await waitForElement(selectors, 1_500);

  if (!element) {
    return {
      ok: false,
      estado: "no_esta_en_pantalla",
      que_era: spec.label,
      alternativa: "menu",
      pagina: destination ?? startedOn ?? "",
    };
  }

  paintHighlight(resolveClosest(element, spec));
  return {
    ok: true,
    estado: navigated ? "navegado_y_resaltado" : "resaltado",
    pagina: destination ?? startedOn ?? "",
    que_es: spec.label,
  };
}

/** Climb to the declared ancestor (payment radios → their fieldset). */
function resolveClosest(element: HTMLElement, spec: TargetSpec): HTMLElement {
  if (!spec.closest) return element;
  return (element.closest(spec.closest) as HTMLElement | null) ?? element;
}

/** Current route straight from the URL — never a React snapshot. */
export function currentRoute(): Route | null {
  return routeFromPathname(window.location.pathname);
}
