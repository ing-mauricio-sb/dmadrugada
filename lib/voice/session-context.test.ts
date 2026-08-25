import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { buildSessionVariables } from "./session-context";

// 2026-08-06 03:30 UTC = 22:30 in Lima → OPEN (21:00–04:30).
const OPEN_NOW = new Date("2026-08-06T03:30:00Z");
// 2026-08-06 17:00 UTC = 12:00 in Lima → CLOSED, opens in 9 h.
const CLOSED_NOW = new Date("2026-08-06T17:00:00Z");

describe("session variables and contextual greeting", () => {
  it("empty cart, open → invites the craving", () => {
    const { firstMessage, dynamicVariables } = buildSessionVariables(
      { page: "menu", cartCount: 0, subtotalCents: 0 },
      OPEN_NOW,
    );
    assert.match(firstMessage, /¿Qué se te antoja\?/);
    assert.equal(dynamicVariables.estado_local, "abierto");
    assert.equal(dynamicVariables.items_carrito, "nada todavía");
    assert.equal(dynamicVariables.subtotal_hablado, "cero soles");
    assert.equal(dynamicVariables.hora_lima, "22:30");
  });

  it("cart with items → offers to close the order, count in words, no slang", () => {
    const { firstMessage } = buildSessionVariables(
      { page: "menu", cartCount: 3, subtotalCents: 5250 },
      OPEN_NOW,
    );
    assert.match(firstMessage, /tres productos/);
    assert.match(firstMessage, /¿Lo cerramos/);
  });

  it("single item is singular", () => {
    const { firstMessage } = buildSessionVariables(
      { page: "menu", cartCount: 1, subtotalCents: 1800 },
      OPEN_NOW,
    );
    assert.match(firstMessage, /un producto/);
  });

  it("on checkout → offers help with the remaining fields", () => {
    const { firstMessage } = buildSessionVariables(
      { page: "checkout", cartCount: 2, subtotalCents: 3600 },
      OPEN_NOW,
    );
    assert.match(firstMessage, /datos que faltan/);
  });

  it("closed → says when it opens IN WORDS and still offers to build the order", () => {
    const { firstMessage, dynamicVariables } = buildSessionVariables(
      { page: "menu", cartCount: 0, subtotalCents: 0 },
      CLOSED_NOW,
    );
    assert.match(firstMessage, /cerrados/);
    assert.match(firstMessage, /nueve horas/);
    assert.doesNotMatch(firstMessage, /\d/, "durations must never be digits");
    assert.match(firstMessage, /Igual te armo el pedido/);
    assert.equal(dynamicVariables.estado_local, "cerrado");
    assert.doesNotMatch(dynamicVariables.detalle_horario, /\d/);
  });

  it("subtotal is spoken, never digits", () => {
    const { dynamicVariables } = buildSessionVariables(
      { page: "carrito", cartCount: 2, subtotalCents: 5250 },
      OPEN_NOW,
    );
    assert.equal(dynamicVariables.subtotal_hablado, "cincuenta y dos soles con cincuenta");
    assert.doesNotMatch(dynamicVariables.subtotal_hablado, /\d/);
  });

  it("prefers the code-built item summary when provided", () => {
    const { dynamicVariables } = buildSessionVariables(
      {
        page: "carrito",
        cartCount: 2,
        subtotalCents: 4000,
        itemsResumen: "2× Alitas x8",
      },
      OPEN_NOW,
    );
    assert.equal(dynamicVariables.items_carrito, "2× Alitas x8");
  });

  it("primer_mensaje rides along as a dynamic variable for the agent config", () => {
    const out = buildSessionVariables(
      { page: "menu", cartCount: 0, subtotalCents: 0 },
      OPEN_NOW,
    );
    assert.equal(out.dynamicVariables.primer_mensaje, out.firstMessage);
  });
});
