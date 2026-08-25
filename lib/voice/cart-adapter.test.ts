import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { productById } from "@/lib/catalog/local-catalog";
import { lineKey } from "@/lib/catalog/line-key";
import { unitPrice } from "@/lib/catalog/pricing";
import type { CartLine, Product, SelectedOption } from "@/lib/catalog/types";
import { LIMITS } from "@/lib/limits";
import {
  addToCart,
  changeCartLine,
  describeProductOptions,
  readCart,
  type CartDeps,
} from "./cart-adapter";

/**
 * In-memory double with REACT semantics: `deps.lines` is the render snapshot
 * and stays frozen during the call — mutations land in `store`, which the
 * assertions read afterwards. An eager double that mutated `deps.lines`
 * in-place would double-count the spoken subtotal and hide real bugs.
 */
function makeDeps(initial: CartLine[] = []) {
  const store = [...initial];
  const calls: string[] = [];
  const deps: CartDeps = {
    lines: [...initial],
    add: ({ product, selections, qty, note }) => {
      calls.push("add");
      store.push(makeLine(product, selections, qty, note));
    },
    setQty: (key, qty) => {
      calls.push(`setQty:${qty}`);
      const line = store.find((l) => l.key === key);
      if (line) line.qty = qty;
    },
    remove: (key) => {
      calls.push("remove");
      const i = store.findIndex((l) => l.key === key);
      if (i >= 0) store.splice(i, 1);
    },
  };
  return { deps, lines: store, calls };
}

function makeLine(
  product: Product,
  selections: SelectedOption[],
  qty: number,
  note?: string,
): CartLine {
  return {
    key: lineKey(product.id, selections, note),
    productId: product.id,
    qty,
    selections,
    note,
    unitPrice: unitPrice(product, selections),
  };
}

function alitasLine(qty = 1): CartLine {
  const product = productById("alitas-8")!;
  const selections: SelectedOption[] = [
    { groupId: "salsa", optionId: "bbq", qty: 1 },
  ];
  return makeLine(product, selections, qty);
}

describe("addToCart", () => {
  it("resolves productId → Product and adds through the real store call", () => {
    const { deps, lines, calls } = makeDeps();
    const result = addToCart(deps, {
      productId: "alitas-8",
      cantidad: 2,
      opciones: [{ grupo: "Elige tu salsa", opcion: "BBQ" }],
    });
    assert.equal(result.estado, "agregado");
    assert.equal(result.cantidad, 2);
    assert.equal(result.producto, "Alitas x8");
    // 2 × S/18 = S/36, spoken — computed by pricing.ts, formatted by speech.ts
    assert.equal(result.linea_total_hablado, "treinta y seis soles");
    assert.equal(result.subtotal_hablado, "treinta y seis soles");
    assert.equal(result.items_pedido, 2);
    assert.deepEqual(calls, ["add"]);
    assert.equal(lines.length, 1);
  });

  it("option names match accent- and case-insensitively (ASR reality)", () => {
    const { deps } = makeDeps();
    const result = addToCart(deps, {
      productId: "alitas-8",
      opciones: [{ grupo: "salsa", opcion: "maracuya picante" }],
    });
    assert.equal(result.estado, "agregado");
    assert.match(String(result.opciones), /Maracuyá/);
  });

  it("required group with a REAL choice → faltan_opciones, never a silent default", () => {
    const { deps, calls } = makeDeps();
    const result = addToCart(deps, { productId: "alitas-8" });
    assert.equal(result.ok, false);
    assert.equal(result.estado, "faltan_opciones");
    assert.equal(result.grupo, "Elige tu salsa");
    assert.deepEqual(result.opciones, [
      "BBQ",
      "Honey Mustard",
      "Buffalo",
      "Acevichada",
      "Maracuyá picante",
    ]);
    assert.deepEqual(calls, [], "nothing may reach the store");
  });

  it("a product with no groups adds in one shot", () => {
    const { deps } = makeDeps();
    const result = addToCart(deps, { productId: "papa-rellena" });
    assert.equal(result.estado, "agregado");
    assert.equal(result.subtotal_hablado, "ocho soles");
  });

  it("unknown product → no_existe, without inventing anything", () => {
    const { deps } = makeDeps();
    assert.equal(
      addToCart(deps, { productId: "sushi-dragon-azul" }).estado,
      "no_existe",
    );
  });

  it("unknown option → opcion_desconocida with the REAL options", () => {
    const { deps } = makeDeps();
    const result = addToCart(deps, {
      productId: "alitas-8",
      opciones: [{ grupo: "salsa", opcion: "alfredo" }],
    });
    assert.equal(result.estado, "opcion_desconocida");
    assert.ok(Array.isArray(result.opciones));
  });

  it("respects LIMITS.MAX_LINE_QTY even if the schema cap ever loosens", () => {
    const { deps } = makeDeps();
    const result = addToCart(deps, {
      productId: "papa-rellena",
      cantidad: 99,
    });
    assert.equal(result.estado, "agregado");
    assert.equal(result.cantidad, LIMITS.MAX_LINE_QTY);
  });

  it("a full cart → pedido_lleno before touching the store", () => {
    const many = Array.from({ length: LIMITS.MAX_CART_LINES }, () =>
      alitasLine(),
    );
    const { deps, calls } = makeDeps(many);
    assert.equal(addToCart(deps, { productId: "papa-rellena" }).estado, "pedido_lleno");
    assert.deepEqual(calls, []);
  });

  it("single-choice group: the last spoken option wins, no invalid doubles", () => {
    const { deps } = makeDeps();
    const result = addToCart(deps, {
      productId: "alitas-8",
      opciones: [
        { grupo: "salsa", opcion: "BBQ" },
        { grupo: "salsa", opcion: "Buffalo" },
      ],
    });
    assert.equal(result.estado, "agregado");
    assert.match(String(result.opciones), /Buffalo/);
    assert.doesNotMatch(String(result.opciones), /BBQ/);
  });

  it("kitchen note travels into the line", () => {
    const { deps, lines } = makeDeps();
    addToCart(deps, { productId: "papa-rellena", nota: "sin cebolla" });
    assert.equal(lines[0]?.note, "sin cebolla");
  });

  it("merge near the cap speaks the delta that ACTUALLY landed", () => {
    // 19 already in the cart; asking for 5 more only fits 1. The agent must
    // say "una", never "cinco" — what it promises live has to match reality.
    const { deps } = makeDeps([alitasLine(19)]);
    const result = addToCart(deps, {
      productId: "alitas-8",
      cantidad: 5,
      opciones: [{ grupo: "salsa", opcion: "BBQ" }],
    });
    assert.equal(result.estado, "agregado");
    assert.equal(result.cantidad, 1);
    assert.match(String(result.aviso), /tope por plato/);
    assert.equal(result.items_pedido, LIMITS.MAX_LINE_QTY);
  });

  it("a line already at the cap refuses without touching the store", () => {
    const { deps, calls } = makeDeps([alitasLine(LIMITS.MAX_LINE_QTY)]);
    const result = addToCart(deps, {
      productId: "alitas-8",
      cantidad: 2,
      opciones: [{ grupo: "salsa", opcion: "BBQ" }],
    });
    assert.equal(result.estado, "tope_alcanzado");
    assert.deepEqual(calls, [], "no misleading toast may fire");
  });

  it("spoken totals honour the store's merge-by-key, all via pricing.ts", () => {
    // Cart already holds 1× Alitas BBQ; adding 2 more of the SAME config
    // merges into one line of 3 — the spoken numbers must match what the
    // screen will show, not just the delta.
    const { deps } = makeDeps([alitasLine(1)]);
    const result = addToCart(deps, {
      productId: "alitas-8",
      cantidad: 2,
      opciones: [{ grupo: "salsa", opcion: "BBQ" }],
    });
    assert.equal(result.estado, "agregado");
    assert.equal(result.items_pedido, 3);
    // 3 × S/18 = S/54, from lineTotal/cartSubtotal — never hand arithmetic.
    assert.equal(result.linea_total_hablado, "cincuenta y cuatro soles");
    assert.equal(result.subtotal_hablado, "cincuenta y cuatro soles");
  });
});

describe("changeCartLine", () => {
  it("1-based position: quitar removes the right line", () => {
    const { deps, lines } = makeDeps([alitasLine(2)]);
    const result = changeCartLine(deps, {
      posicion: 1,
      accion: "quitar",
      producto_esperado: "Alitas x8",
    });
    assert.equal(result.estado, "quitado");
    assert.equal(lines.length, 0);
    assert.equal(result.subtotal_hablado, "cero soles");
  });

  it("mismatched producto_esperado → el_pedido_cambio and NOTHING is deleted", () => {
    const { deps, lines, calls } = makeDeps([alitasLine(2)]);
    const result = changeCartLine(deps, {
      posicion: 1,
      accion: "quitar",
      producto_esperado: "Chaufa de pollo",
    });
    assert.equal(result.estado, "el_pedido_cambio");
    assert.equal(lines.length, 1, "the race defence must not delete");
    assert.deepEqual(calls, []);
  });

  it("restar to zero removes; sumar bumps; fijar sets", () => {
    const { deps, lines } = makeDeps([alitasLine(1)]);
    assert.equal(
      changeCartLine(deps, { posicion: 1, accion: "sumar" }).cantidad,
      2,
    );
    assert.equal(
      changeCartLine(deps, { posicion: 1, accion: "fijar", cantidad: 5 }).cantidad,
      5,
    );
    const gone = changeCartLine(deps, { posicion: 1, accion: "restar", cantidad: 5 });
    assert.equal(gone.estado, "quitado");
    assert.equal(lines.length, 0);
  });

  it("an out-of-range position answers with the current cart, not an exception", () => {
    const { deps } = makeDeps([alitasLine(1)]);
    const result = changeCartLine(deps, { posicion: 9, accion: "quitar" });
    assert.equal(result.estado, "posicion_invalida");
    assert.equal(result.items_pedido, 1);
  });
});

describe("readCart / describeProductOptions", () => {
  it("reads positions, spoken totals and units", () => {
    const result = readCart([alitasLine(2)]);
    assert.equal(result.estado, "con_items");
    const lineas = result.lineas as Array<Record<string, unknown>>;
    assert.equal(lineas[0].posicion, 1);
    assert.equal(lineas[0].cantidad, 2);
    assert.equal(result.subtotal_hablado, "treinta y seis soles");
  });

  it("empty cart is a state, not an error", () => {
    assert.equal(readCart([]).estado, "vacio");
  });

  it("open_product payload: real groups, spoken deltas, 'sin costo' for free", () => {
    const result = describeProductOptions(productById("alitas-8")!);
    const grupos = result.grupos as Array<Record<string, unknown>>;
    const salsa = grupos.find((g) => g.grupo === "Elige tu salsa")!;
    assert.equal(salsa.obligatorio, true);
    const opciones = salsa.opciones as Array<Record<string, string>>;
    assert.equal(opciones.find((o) => o.nombre === "BBQ")?.extra_hablado, "sin costo");
    assert.equal(
      opciones.find((o) => o.nombre === "Acevichada")?.extra_hablado,
      "dos soles más",
    );
    // Nothing here may leak an id or digits — it all gets spoken.
    assert.doesNotMatch(JSON.stringify(result), /"(id|productId)":/);
  });
});
