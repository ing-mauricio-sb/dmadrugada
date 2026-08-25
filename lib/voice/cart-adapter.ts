import { lineKey } from "@/lib/catalog/line-key";
import { productById } from "@/lib/catalog/local-catalog";
import { resolveProduct } from "./product-lookup";
import {
  cartSubtotal,
  describeSelections,
  lineTotal,
  unitPrice,
  validateSelections,
} from "@/lib/catalog/pricing";
import type {
  CartLine,
  ModifierGroup,
  Product,
  SelectedOption,
} from "@/lib/catalog/types";
import { LIMITS } from "@/lib/limits";
import type { ToolResult } from "./bridge";
import { numberWords, speakDelta, speakPrice } from "./speech";

/**
 * Translates voice-tool arguments into operations on the REAL cart store.
 *
 * Zero parallel paths: `add` here is the same `add()` the "Agregar" button
 * calls — same lineKey, same toast, same Zod-validated persistence. And zero
 * price arithmetic of its own: every amount comes from pricing.ts
 * (`unitPrice`/`lineTotal`/`cartSubtotal`) and is only FORMATTED here via
 * `speakPrice`. Reimplementing money math in this file is the silent-drift
 * bug the review must always reject.
 *
 * Pure with injected deps — testable under `node --test` without React.
 *
 * One deliberate divergence from the UI's quickAdd: the UI's
 * `defaultSelections` pre-picks the first option of required single-choice
 * groups (salsa → BBQ). By voice that would silently decide FOR the customer.
 * The acceptance spec is explicit — "producto con salsa obligatoria → abre
 * ficha y pregunta" — so required groups are auto-filled ONLY when exactly
 * one option is available (no real choice); otherwise `faltan_opciones`.
 */

export type CartDeps = {
  lines: CartLine[];
  add: (input: {
    product: Product;
    selections: SelectedOption[];
    qty: number;
    note?: string;
  }) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
};

export type AddToCartArgs = {
  productId: string;
  cantidad?: number;
  opciones?: { grupo: string; opcion: string }[];
  nota?: string;
};

export type ChangeCartLineArgs = {
  posicion: number;
  accion: "sumar" | "restar" | "quitar" | "fijar";
  cantidad?: number;
  producto_esperado?: string;
};

/** Accent-insensitive match, same normalization the menu search uses. */
function norm(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLocaleLowerCase("es-PE")
    .trim();
}

function looselyEqual(a: string, b: string): boolean {
  const na = norm(a);
  const nb = norm(b);
  return na === nb || na.includes(nb) || nb.includes(na);
}

function availableOptions(group: ModifierGroup) {
  return group.options.filter((option) => option.available !== false);
}

/**
 * Optional groups the customer has NOT touched — travels in tool results so
 * the agent can offer "¿le sumo agregados o cremas?" in the same turn,
 * without a second tool call.
 */
function pendingOptionalGroups(
  product: Product,
  selections: SelectedOption[],
): string[] {
  return (product.groups ?? [])
    .filter(
      (group) =>
        group.min === 0 && !selections.some((s) => s.groupId === group.id),
    )
    .map((group) => group.label);
}

function unitsInCart(lines: CartLine[]): number {
  return lines.reduce((sum, line) => sum + line.qty, 0);
}

// ---------------------------------------------------------------------------

export function readCart(lines: CartLine[]): ToolResult {
  if (lines.length === 0) {
    return { ok: true, estado: "vacio", items_pedido: 0 };
  }
  return {
    ok: true,
    estado: "con_items",
    lineas: lines.map((line, i) => {
      const product = productById(line.productId);
      return {
        posicion: i + 1,
        producto: product?.name ?? "Producto no disponible",
        opciones: product ? describeSelections(product, line.selections) : "",
        nota: line.note ?? "",
        cantidad: line.qty,
        total_hablado: speakPrice(lineTotal(line)),
      };
    }),
    items_pedido: unitsInCart(lines),
    subtotal_hablado: speakPrice(cartSubtotal(lines)),
  };
}

/** The real options of a dish, resolved locally for `open_product`. */
export function describeProductOptions(product: Product): ToolResult {
  return {
    ok: true,
    producto: product.name,
    precio_hablado: speakPrice(product.basePrice),
    descripcion: product.desc,
    grupos: (product.groups ?? []).map((group) => ({
      grupo: group.label,
      obligatorio: group.min >= 1,
      elige_hasta: group.max,
      opciones: availableOptions(group).map((option) => ({
        nombre: option.label,
        extra_hablado: speakDelta(option.priceDelta) || "sin costo",
      })),
    })),
  };
}

export function addToCart(deps: CartDeps, args: AddToCartArgs): ToolResult {
  const product = resolveProduct(args.productId);
  if (!product) return { ok: false, estado: "no_existe" };
  if (product.available === false) {
    return { ok: false, estado: "agotado", producto: product.name };
  }
  if (deps.lines.length >= LIMITS.MAX_CART_LINES) {
    return { ok: false, estado: "pedido_lleno" };
  }

  // The schema caps spoken quantity at 10 (ASR safety); the store's real cap
  // still applies here in case the schema ever loosens.
  const cantidad = Math.max(1, Math.min(args.cantidad ?? 1, LIMITS.MAX_LINE_QTY));

  // Resolve the customer's spoken options against the REAL groups.
  const selections: SelectedOption[] = [];
  for (const pick of args.opciones ?? []) {
    const group = (product.groups ?? []).find(
      (g) => g.id === pick.grupo || looselyEqual(g.label, pick.grupo),
    );
    if (!group) {
      return {
        ok: false,
        estado: "opcion_desconocida",
        producto: product.name,
        grupos: (product.groups ?? []).map((g) => g.label),
      };
    }
    const option =
      group.options.find((o) => o.id === pick.opcion) ??
      group.options.find((o) => looselyEqual(o.label, pick.opcion));
    if (!option) {
      return {
        ok: false,
        estado: "opcion_desconocida",
        producto: product.name,
        grupo: group.label,
        opciones: availableOptions(group).map((o) => o.label),
      };
    }
    if (option.available === false) {
      return {
        ok: false,
        estado: "opcion_agotada",
        producto: product.name,
        grupo: group.label,
        opciones: availableOptions(group).map((o) => o.label),
      };
    }

    const existing = selections.find(
      (s) => s.groupId === group.id && s.optionId === option.id,
    );
    if (existing) {
      existing.qty += 1;
    } else if (group.max === 1) {
      // Single-choice group: the last spoken option wins.
      const withoutGroup = selections.filter((s) => s.groupId !== group.id);
      selections.length = 0;
      selections.push(...withoutGroup, {
        groupId: group.id,
        optionId: option.id,
        qty: 1,
      });
    } else {
      selections.push({ groupId: group.id, optionId: option.id, qty: 1 });
    }
  }

  // Auto-fill only where there is no real decision to make.
  for (const group of product.groups ?? []) {
    if (group.min < 1) continue;
    const chosen = selections.filter((s) => s.groupId === group.id);
    if (chosen.length > 0) continue;
    const options = availableOptions(group);
    if (options.length === 1 && group.min === 1 && group.max === 1) {
      selections.push({ groupId: group.id, optionId: options[0].id, qty: 1 });
    }
  }

  // Any required group still unsatisfied → the interesting case: the handler
  // opens the sheet and highlights it BEFORE this result reaches the model.
  for (const group of product.groups ?? []) {
    if (group.min < 1) continue;
    const chosenQty = selections
      .filter((s) => s.groupId === group.id)
      .reduce((sum, s) => sum + s.qty, 0);
    if (chosenQty < group.min) {
      return {
        ok: false,
        estado: "faltan_opciones",
        producto: product.name,
        grupo: group.label,
        // For the handler's highlight only — stripped before reaching the
        // model (ids are never spoken, doc 04 §4.4).
        grupo_id: group.id,
        opciones: availableOptions(group).map((o) => o.label),
        opcionales_disponibles: pendingOptionalGroups(product, selections),
      };
    }
  }

  // Same validator the server runs — belt and braces after the resolution.
  const problems = validateSelections(product, selections);
  if (problems.length > 0) {
    return {
      ok: false,
      estado: "opciones_invalidas",
      producto: product.name,
      detalle: problems[0],
    };
  }

  // The store merges same-key lines and SILENTLY caps at MAX_LINE_QTY
  // (store.tsx:112-117) without reporting what actually applied. The agent
  // must speak the truth of what landed, so the cap is resolved HERE first.
  const key = lineKey(product.id, selections, args.nota);
  const existing = deps.lines.find((l) => l.key === key);
  const mergedQty = Math.min(
    (existing?.qty ?? 0) + cantidad,
    LIMITS.MAX_LINE_QTY,
  );
  const applied = mergedQty - (existing?.qty ?? 0);

  if (applied === 0) {
    // Already at the per-line cap: touching the store would only fire a
    // misleading "agregado" toast for a no-op.
    return {
      ok: false,
      estado: "tope_alcanzado",
      producto: product.name,
      cantidad_en_pedido: existing?.qty ?? 0,
      subtotal_hablado: speakPrice(cartSubtotal(deps.lines)),
    };
  }

  deps.add({ product, selections, qty: cantidad, note: args.nota });

  // Spoken totals come from simulating what the store just did — building the
  // REAL line (same lineKey, same frozen unitPrice, same merge-by-key with the
  // same cap) and pricing it with lineTotal/cartSubtotal. No arithmetic of our
  // own: if pricing rules ever change, this follows them automatically.
  const mergedLine: CartLine = {
    key,
    productId: product.id,
    qty: mergedQty,
    selections,
    note: args.nota,
    unitPrice: existing?.unitPrice ?? unitPrice(product, selections),
  };
  const nextLines = existing
    ? deps.lines.map((l) => (l.key === key ? mergedLine : l))
    : [...deps.lines, mergedLine];

  return {
    ok: true,
    estado: "agregado",
    producto: product.name,
    opciones: describeSelections(product, selections),
    // The delta that ACTUALLY landed after the cap — never the raw request.
    cantidad: applied,
    ...(applied < cantidad
      ? {
          aviso: `solo entraron ${numberWords(applied)} porque el tope por plato es ${numberWords(LIMITS.MAX_LINE_QTY)}`,
        }
      : {}),
    linea_total_hablado: speakPrice(lineTotal(mergedLine)),
    items_pedido: unitsInCart(nextLines),
    subtotal_hablado: speakPrice(cartSubtotal(nextLines)),
    opcionales_disponibles: pendingOptionalGroups(product, selections),
  };
}

export function changeCartLine(
  deps: CartDeps,
  args: ChangeCartLineArgs,
): ToolResult {
  const line = deps.lines[args.posicion - 1];
  if (!line) {
    // Spread FIRST: readCart carries its own ok/estado and must not win.
    return { ...readCart(deps.lines), ok: false, estado: "posicion_invalida" };
  }

  const product = productById(line.productId);
  const nombre = product?.name ?? "producto";

  // Race defence: the customer may have touched the screen while the agent
  // was talking. If the name the agent believes is there doesn't match,
  // nothing is deleted — the agent re-reads instead.
  if (args.producto_esperado && !looselyEqual(nombre, args.producto_esperado)) {
    return { ...readCart(deps.lines), ok: false, estado: "el_pedido_cambio" };
  }

  const step = Math.max(1, args.cantidad ?? 1);
  let newQty: number;
  switch (args.accion) {
    case "sumar":
      newQty = line.qty + step;
      break;
    case "restar":
      newQty = line.qty - step;
      break;
    case "quitar":
      newQty = 0;
      break;
    case "fijar":
      if (args.cantidad === undefined) {
        return { ok: false, estado: "falta_cantidad" };
      }
      newQty = args.cantidad;
      break;
  }
  newQty = Math.min(newQty, LIMITS.MAX_LINE_QTY);

  const removed = newQty <= 0;
  if (removed) {
    deps.remove(line.key);
  } else {
    deps.setQty(line.key, newQty);
  }

  // Spoken totals come from a simulated copy — `deps.lines` is the pre-change
  // snapshot and React state updates land after this returns.
  const nextLines = removed
    ? deps.lines.filter((l) => l.key !== line.key)
    : deps.lines.map((l) => (l.key === line.key ? { ...l, qty: newQty } : l));

  return {
    ok: true,
    estado: removed ? "quitado" : "cambiado",
    producto: nombre,
    cantidad: removed ? 0 : newQty,
    items_pedido: unitsInCart(nextLines),
    subtotal_hablado: speakPrice(cartSubtotal(nextLines)),
  };
}
