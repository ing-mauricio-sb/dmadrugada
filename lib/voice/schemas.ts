import { z } from "zod";

import { MENU } from "@/lib/catalog/local-catalog";
import { TARGET_IDS } from "./targets";

/**
 * Tool contracts — the single source of truth.
 *
 * These schemas feed BOTH sides of the wire: `toolDefinitions()` emits the
 * JSON Schema that `scripts/elevenlabs-agent.ts` registers on the agent, and
 * the handlers parse incoming args with the same Zod objects. Editing the
 * dashboard by hand is how the two sides drift and tools start failing
 * silently — never do it.
 *
 * Convention (doc 04): tool NAMES in English (they are code); descriptions,
 * enums and payload fields in Spanish (they are the surface the LLM reasons
 * over — mixing languages there degrades tool selection).
 */

const CATEGORY_IDS = MENU.categories.map((c) => c.id);

// `cantidad` caps at 10 although the store allows 20: "veinte alitas" by voice
// is almost always an ASR error. The cart adapter still applies the real cap.
const cantidad = z.int().min(1).max(10);

export const toolArgSchemas = {
  show_on_screen: z
    .object({
      target: z
        .enum(TARGET_IDS as [string, ...string[]])
        .describe("Qué quieres mostrarle. Solo estos valores."),
      productId: z
        .string()
        .max(60)
        .optional()
        .describe('Solo si target es "producto". Id exacto de la carta.'),
      categoryId: z
        .enum(CATEGORY_IDS as [string, ...string[]])
        .optional()
        .describe('Solo si target es "categoria".'),
    })
    .strict(),

  read_cart: z.object({}).strict(),

  open_product: z
    .object({
      productId: z.string().max(60).describe("Id exacto de la carta."),
    })
    .strict(),

  add_to_cart: z
    .object({
      productId: z.string().max(60).describe("Id exacto de la carta."),
      cantidad: cantidad.default(1).describe("Cuántas unidades quiere."),
      opciones: z
        .array(
          z
            .object({
              grupo: z.string().max(60).describe("Nombre del grupo, como te lo di."),
              opcion: z.string().max(60).describe("Nombre de la opción elegida."),
            })
            .strict(),
        )
        .max(10)
        .optional()
        .describe("Las opciones que el cliente eligió, si el plato las tiene."),
      nota: z
        .string()
        .max(120)
        .optional()
        .describe("Nota corta para cocina, solo si el cliente la pidió."),
    })
    .strict(),

  change_cart_line: z
    .object({
      posicion: z
        .int()
        .min(1)
        .max(50)
        .describe("La posición que te dio la última lectura del pedido."),
      accion: z
        .enum(["sumar", "restar", "quitar", "fijar"])
        .describe("Qué hacer con esa línea."),
      cantidad: cantidad
        .optional()
        .describe('Solo con "fijar": la cantidad final.'),
      producto_esperado: z
        .string()
        .max(80)
        .optional()
        .describe(
          "El nombre que crees que está en esa posición, para no equivocarte si el cliente tocó la pantalla mientras hablabas.",
        ),
    })
    .strict(),

  search_menu: z
    .object({
      consulta: z
        .string()
        .max(40)
        .describe("Lo que se escribe en el buscador. Texto vacío lo limpia."),
    })
    .strict(),

  escalate_to_human: z
    .object({
      motivo: z
        .enum(["reclamo", "problema_con_pedido", "pide_persona", "no_pude_ayudar"])
        .describe("Por qué lo estás pasando a una persona."),
    })
    .strict(),
} as const;

export type ToolName = keyof typeof toolArgSchemas;

export const TOOL_NAMES = Object.keys(toolArgSchemas) as ToolName[];

/** Dashboard-facing description of each tool (doc 04 §2, verbatim intent). */
export const toolDescriptions: Record<ToolName, string> = {
  show_on_screen:
    "Lleva al cliente a un punto concreto de la web y lo resalta con un borde animado. Si ese punto está en otra pantalla, navega solo y luego lo resalta. Úsala siempre que digas «acá», «abajo», «este botón» o «te llevo». Nunca describas un botón sin resaltarlo primero. Después de llamarla, di en una frase corta qué está viendo.",
  read_cart:
    "Lee el pedido actual del cliente: posiciones, platos, opciones y el subtotal hablado. Ya te llega actualizado solo, así que casi nunca la vas a necesitar.",
  open_product:
    "Abre la ficha de un plato para que el cliente elija salsas, tamaño o agregados. Úsala cuando el plato tenga opciones y el cliente aún no las eligió. Devuelve las opciones reales: no las inventes ni las recites todas, ofrece máximo tres.",
  add_to_cart:
    "Agrega un plato al pedido del cliente. Solo si el cliente lo pidió claramente. Después de agregar, di qué agregaste y cuánto va el pedido, usando el texto que te devuelve la herramienta. Nunca digas «voy a agregarlo»: agrégalo y cuenta lo que pasó.",
  change_cart_line:
    "Cambia la cantidad de algo que ya está en el pedido, o lo quita. Usa la posición que te dio la última lectura del pedido y escribe también el nombre que crees que está ahí, para no equivocarte si el cliente tocó la pantalla mientras hablabas.",
  search_menu:
    "Escribe en el buscador de la carta por el cliente, para que vea en pantalla lo que están hablando. Manda texto vacío para limpiarlo.",
  escalate_to_human:
    "Pasa la conversación a WhatsApp con una persona del local. Úsala si hay un reclamo, si algo salió mal con un pedido, si el cliente pide hablar con alguien, o si ya intentaste dos veces y no pudiste. No la uses para dudas de la carta.",
};

export type ToolDefinition = {
  name: ToolName;
  description: string;
  parameters: Record<string, unknown>;
};

/**
 * ElevenLabs accepts a RESTRICTED JSON-schema dialect for tool parameters —
 * its API answers 422 `extra_forbidden` for `additionalProperties` and
 * `maxItems` (both verified live). Rather than discovering the dialect one
 * 422 at a time, only keywords proven to pass are forwarded. Strictness is
 * not lost: the Zod schemas above still `.strict()`-parse every incoming
 * call in the handlers, which is the defence that actually matters — the
 * transport schema only guides the model.
 */
const ELEVENLABS_SCHEMA_KEYS = new Set([
  "type",
  "description",
  "properties",
  "required",
  "items",
  "enum",
  "maxLength",
]);

function sanitizeForElevenLabs(node: unknown): unknown {
  if (node === null || typeof node !== "object" || Array.isArray(node)) {
    return node;
  }
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(node)) {
    if (!ELEVENLABS_SCHEMA_KEYS.has(key)) continue;
    if (key === "properties" && value && typeof value === "object") {
      // Property NAMES are arbitrary — recurse into each value, never filter
      // the keys themselves.
      const props: Record<string, unknown> = {};
      for (const [prop, schema] of Object.entries(value)) {
        props[prop] = sanitizeForElevenLabs(schema);
      }
      out.properties = props;
    } else if (key === "items") {
      out.items = sanitizeForElevenLabs(value);
    } else {
      out[key] = value;
    }
  }
  return out;
}

/** JSON Schema for the ElevenLabs dashboard/API, straight from Zod. */
export function toolDefinitions(): ToolDefinition[] {
  return TOOL_NAMES.map((name) => {
    const jsonSchema = z.toJSONSchema(toolArgSchemas[name], {
      target: "draft-7",
      io: "input",
    });
    return {
      name,
      description: toolDescriptions[name],
      parameters: sanitizeForElevenLabs(jsonSchema) as Record<string, unknown>,
    };
  });
}
