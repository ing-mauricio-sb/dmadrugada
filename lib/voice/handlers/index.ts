import { formatPrice } from "@/lib/catalog/pricing";
import { productById } from "@/lib/catalog/local-catalog";
import { waLink } from "@/lib/site";
import { getUiHooks, type ToolResult } from "../bridge";
import { waitForPathname } from "../highlight";
import { toolArgSchemas, type ToolName } from "../schemas";
import {
  addToCartHandler,
  changeCartLineHandler,
  openProduct,
  readCartHandler,
} from "./cart-tools";
import { currentRoute, showOnScreen } from "./show-on-screen";
import type { HandlerDeps } from "./types";

/**
 * Assembles the full tool registry for the bridge. Note what is ABSENT:
 * there is no submit/confirm tool here and never will be — the agent's
 * terminal action is highlighting the confirm button (doc 01 §4.3).
 */
export function buildHandlers(
  deps: HandlerDeps,
): Record<ToolName, (args: unknown) => Promise<ToolResult>> {
  return {
    show_on_screen: (args) => showOnScreen(deps, args),
    read_cart: () => readCartHandler(deps),
    open_product: (args) => openProduct(deps, args),
    add_to_cart: (args) => addToCartHandler(deps, args),
    change_cart_line: (args) => changeCartLineHandler(deps, args),
    search_menu: (args) => searchMenu(deps, args),
    escalate_to_human: (args) => escalateToHuman(deps, args),
  };
}

async function searchMenu(
  deps: HandlerDeps,
  rawArgs: unknown,
): Promise<ToolResult> {
  const parsed = toolArgSchemas.search_menu.safeParse(rawArgs);
  if (!parsed.success) return { ok: false, estado: "desconocido" };

  if (currentRoute() !== "menu") {
    deps.navigate("/");
    if (!(await waitForPathname("/"))) {
      return { ok: false, estado: "no_disponible" };
    }
  }

  const setMenuQuery = getUiHooks().setMenuQuery;
  if (!setMenuQuery) return { ok: false, estado: "no_disponible" };

  // Written through React state — never the DOM (doc 08 §2: no innerHTML).
  const consulta = parsed.data.consulta.trim();
  setMenuQuery(consulta);
  return {
    ok: true,
    estado: consulta ? "mostrando_resultados" : "buscador_limpio",
    consulta,
  };
}

const ESCALATION_LABELS: Record<string, string> = {
  reclamo: "tengo un reclamo",
  problema_con_pedido: "tengo un problema con mi pedido",
  pide_persona: "quiero hablar con una persona",
  no_pude_ayudar: "necesito ayuda con mi pedido",
};

async function escalateToHuman(
  deps: HandlerDeps,
  rawArgs: unknown,
): Promise<ToolResult> {
  const parsed = toolArgSchemas.escalate_to_human.safeParse(rawArgs);
  if (!parsed.success) return { ok: false, estado: "desconocido" };

  // The summary is built by CODE from the store — never worded by the model,
  // which could embed hallucinated prices into a message to the business.
  const pieces = [
    `Hola D'Madrugada 🌙, vengo del asistente de voz: ${ESCALATION_LABELS[parsed.data.motivo]}.`,
  ];
  if (deps.lines.length > 0) {
    const items = deps.lines
      .map((line) => {
        const name = productById(line.productId)?.name ?? "producto";
        return `${line.qty}× ${name}`;
      })
      .join(", ");
    pieces.push(`Mi pedido va así: ${items} (subtotal ${formatPrice(deps.subtotal)}).`);
  }

  // window.open from a tool callback is NOT a user gesture — popup blockers
  // eat it. A visible button the customer taps is the reliable path.
  deps.onEscalate(waLink(pieces.join(" ")));
  return {
    ok: true,
    estado: "boton_listo",
    nota: "El botón verde de WhatsApp quedó en pantalla. Dile que lo toque para seguir con una persona.",
  };
}
