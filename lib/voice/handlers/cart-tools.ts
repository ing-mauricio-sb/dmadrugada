import { getUiHooks, type ToolResult } from "../bridge";
import {
  addToCart,
  changeCartLine,
  describeProductOptions,
  readCart,
  type CartDeps,
} from "../cart-adapter";
import { cssEscape, paintHighlight, waitForElement, waitForPathname } from "../highlight";
import { resolveProduct } from "../product-lookup";
import { toolArgSchemas } from "../schemas";
import { currentRoute } from "./show-on-screen";
import type { HandlerDeps } from "./types";

/**
 * Thin wrappers: parse with the SAME Zod schemas registered on the agent,
 * delegate to the pure cart-adapter, and do the UI side effects (open the
 * sheet, highlight the missing group) that turn a failed add into a useful
 * action instead of a second LLM round-trip.
 */

function cartDeps(deps: HandlerDeps): CartDeps {
  return {
    lines: deps.lines,
    add: deps.add,
    setQty: deps.setQty,
    remove: deps.remove,
  };
}

/** The product sheet lives in MenuScreen — get there first if needed. */
async function ensureMenuRoute(deps: HandlerDeps): Promise<boolean> {
  if (currentRoute() === "menu") return true;
  deps.navigate("/");
  return waitForPathname("/");
}

export async function openProduct(
  deps: HandlerDeps,
  rawArgs: unknown,
): Promise<ToolResult> {
  const parsed = toolArgSchemas.open_product.safeParse(rawArgs);
  if (!parsed.success) return { ok: false, estado: "desconocido" };

  const product = resolveProduct(parsed.data.productId);
  if (!product) return { ok: false, estado: "no_existe" };
  if (product.available === false) {
    return { ok: false, estado: "agotado", producto: product.name };
  }

  await ensureMenuRoute(deps);
  const opened = getUiHooks().openProductSheet?.(product.id) ?? false;

  // Options resolve locally — zero network, the whole point of a client tool.
  return { ...describeProductOptions(product), ficha_abierta: opened };
}

export async function addToCartHandler(
  deps: HandlerDeps,
  rawArgs: unknown,
): Promise<ToolResult> {
  const parsed = toolArgSchemas.add_to_cart.safeParse(rawArgs);
  if (!parsed.success) return { ok: false, estado: "desconocido" };

  const result = addToCart(cartDeps(deps), parsed.data);

  if (result.estado === "faltan_opciones") {
    // The interesting case: open the sheet AND highlight the exact group
    // BEFORE answering, so the agent's next sentence matches the screen.
    const { grupo_id, ...speakable } = result;
    let accion_ui = "no_pude_abrir_la_ficha";
    // Re-resolve: the model may have sent a NAME; the sheet needs the real id.
    const resolvedId = resolveProduct(parsed.data.productId)?.id;
    if (resolvedId && (await ensureMenuRoute(deps))) {
      const opened = getUiHooks().openProductSheet?.(resolvedId) ?? false;
      if (opened && typeof grupo_id === "string") {
        const group = await waitForElement(
          [`[data-group="${cssEscape(grupo_id)}"]`],
          1_000,
        );
        if (group) paintHighlight(group);
        accion_ui = "abri_la_ficha_y_la_resalte";
      }
    }
    return { ...speakable, accion_ui };
  }

  // On success the store itself already announced through the toast region —
  // same channel as the button, nothing extra to do here.
  return result;
}

export async function changeCartLineHandler(
  deps: HandlerDeps,
  rawArgs: unknown,
): Promise<ToolResult> {
  const parsed = toolArgSchemas.change_cart_line.safeParse(rawArgs);
  if (!parsed.success) return { ok: false, estado: "desconocido" };
  return changeCartLine(cartDeps(deps), parsed.data);
}

export async function readCartHandler(deps: HandlerDeps): Promise<ToolResult> {
  return readCart(deps.lines);
}
