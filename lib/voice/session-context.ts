import { openStateAt } from "@/lib/hours";
import type { Route } from "./routes";
import { numberWords, speakDuration, speakPrice } from "./speech";

/**
 * Everything /api/voice/session computes for a new conversation: the
 * contextual first message (never a generic "¿en qué puedo ayudarte?") and
 * the dynamic variables the agent prompt interpolates.
 *
 * Pure and clock-injected so the greeting table is testable. The SERVER owns
 * the clock — the visitor's device timezone is never trusted (same rule as
 * lib/hours.ts).
 *
 * The request tells us page/cart as SPEECH CONTEXT only. Nothing here has
 * authority over money: subtotalCents is formatted for the ear and the real
 * total is recomputed by computeOrder() at confirmation, like every order.
 */

export type SessionInput = {
  page: Route;
  cartCount: number;
  subtotalCents: number;
  /** "2× Alitas x8, 1× Chaufa" — built by code in the client, max 200 chars. */
  itemsResumen?: string;
};

export type SessionVariables = {
  firstMessage: string;
  dynamicVariables: Record<string, string>;
};

const PAGE_LABELS: Record<Route, string> = {
  menu: "la carta",
  carrito: "su pedido",
  checkout: "la pantalla de pago",
  confirmacion: "la confirmación de su pedido",
  cuenta: "su cuenta",
};

export function buildSessionVariables(
  input: SessionInput,
  now: Date,
): SessionVariables {
  const state = openStateAt(now);
  const firstMessage = greeting(input, state.isOpen, state.minutesUntilChange);

  const itemsCarrito =
    input.cartCount === 0
      ? "nada todavía"
      : (input.itemsResumen ??
        `${numberWords(input.cartCount)} ${input.cartCount === 1 ? "producto" : "productos"}`);

  return {
    firstMessage,
    dynamicVariables: {
      hora_lima: limaClock(now),
      estado_local: state.isOpen ? "abierto" : "cerrado",
      // Everything in the dynamic variables can end up PRONOUNCED — durations
      // must be speakDuration ("nueve horas"), never the screen's "9 h".
      detalle_horario: state.isOpen
        ? `Cierra en ${speakDuration(state.minutesUntilChange)}.`
        : `Abre en ${speakDuration(state.minutesUntilChange)}.`,
      pagina_actual: PAGE_LABELS[input.page],
      items_carrito: itemsCarrito,
      subtotal_hablado:
        input.cartCount === 0 ? "cero soles" : speakPrice(input.subtotalCents),
      contexto_extra: "",
      primer_mensaje: firstMessage,
    },
  };
}

/**
 * The greeting IS the first impression, computed here at zero token cost.
 * "Hola, soy el asistente virtual" is exactly the robot we do not want.
 */
function greeting(
  input: SessionInput,
  isOpen: boolean,
  minutesUntilChange: number,
): string {
  if (!isOpen) {
    return `En este momento estamos cerrados, abrimos en ${speakDuration(
      minutesUntilChange,
    )}. Igual te armo el pedido si quieres, ¿qué se te antoja?`;
  }
  if (input.page === "checkout" && input.cartCount > 0) {
    return "Ya casi está tu pedido. Si quieres te ayudo con los datos que faltan.";
  }
  if (input.cartCount > 0) {
    const productos =
      input.cartCount === 1
        ? "un producto"
        : `${numberWords(input.cartCount)} productos`;
    return `Ya tienes ${productos} en tu pedido. ¿Lo cerramos o quieres agregar algo más?`;
  }
  return "¿Qué se te antoja? Cuéntame y lo voy armando por ti.";
}

/** "23:42" in Lima, derived with the same fixed offset as lib/hours.ts. */
function limaClock(now: Date): string {
  const lima = new Date(now.getTime() - 5 * 3_600_000);
  const hh = String(lima.getUTCHours()).padStart(2, "0");
  const mm = String(lima.getUTCMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}
