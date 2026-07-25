import { test } from "node:test";
import assert from "node:assert/strict";

import { computeOrder, makeOrderRef } from "./compute";
import { soles } from "@/lib/catalog/pricing";
import type { CreateOrderInput } from "./types";

/**
 * `computeOrder` is the trust boundary: everything the browser sends passes
 * through here, and every price the customer is charged is decided here.
 */

const delivery = {
  name: "Ana Torres",
  phone: "987654321",
  zoneId: "centro",
  address: "Av. Balta 123",
};

const order = (items: CreateOrderInput["items"]): CreateOrderInput => ({
  items,
  delivery,
  paymentMethod: "cash_on_delivery",
});

test("prices come from the catalog, never from the request", () => {
  const result = computeOrder(
    order([
      {
        productId: "alitas-8",
        qty: 1,
        selections: [{ groupId: "salsa", optionId: "bbq", qty: 1 }],
        // A tampered client would send its own numbers here; the type does not
        // even carry them, and nothing below reads them.
      },
    ]),
  );
  assert.ok(result.ok);
  assert.equal(result.order.subtotal, soles(18));
});

test("modifier deltas and quantities compound correctly", () => {
  const result = computeOrder(
    order([
      {
        productId: "alitas-8",
        qty: 2,
        selections: [
          { groupId: "salsa", optionId: "acevichada", qty: 1 }, // +2
          { groupId: "alitas-extras", optionId: "papas", qty: 1 }, // +5
        ],
      },
      { productId: "chicha", qty: 1, selections: [] }, // 6
    ]),
  );
  assert.ok(result.ok);
  assert.equal(result.order.subtotal, soles(25 * 2 + 6));
  assert.equal(result.order.deliveryFee, soles(4)); // Chiclayo Centro
  assert.equal(result.order.total, soles(60));
});

test("a missing required group is rejected", () => {
  const result = computeOrder(
    order([{ productId: "alitas-8", qty: 1, selections: [] }]),
  );
  assert.equal(result.ok, false);
});

test("a selection borrowed from another product is rejected", () => {
  const result = computeOrder(
    order([
      {
        productId: "alitas-8",
        qty: 1,
        selections: [
          { groupId: "salsa", optionId: "bbq", qty: 1 },
          { groupId: "burger-extras", optionId: "tocino", qty: 1 },
        ],
      },
    ]),
  );
  assert.equal(result.ok, false);
});

test("a phantom option cannot satisfy a required group", () => {
  // Regression: counting selections that do not resolve let an order through
  // with no sauce chosen, priced at base — the kitchen would not know what to
  // cook.
  const result = computeOrder(
    order([
      {
        productId: "alitas-8",
        qty: 1,
        selections: [{ groupId: "salsa", optionId: "fantasma", qty: 1 }],
      },
    ]),
  );
  assert.equal(result.ok, false);
});

test("an unknown product is rejected", () => {
  const result = computeOrder(
    order([{ productId: "no-existe", qty: 1, selections: [] }]),
  );
  assert.equal(result.ok, false);
});

test("an invalid delivery zone is rejected", () => {
  const result = computeOrder({
    items: [{ productId: "chicha", qty: 1, selections: [] }],
    delivery: { ...delivery, zoneId: "gratis" },
    paymentMethod: "cash_on_delivery",
  });
  assert.equal(result.ok, false);
});

test("exceeding a group max is rejected", () => {
  const result = computeOrder(
    order([
      {
        productId: "alitas-8",
        qty: 1,
        selections: [
          { groupId: "salsa", optionId: "bbq", qty: 1 },
          ...["mayonesa", "ketchup", "mostaza", "aji"].map((o) => ({
            groupId: "cremas",
            optionId: o,
            qty: 1,
          })),
        ],
      },
    ]),
  );
  assert.equal(result.ok, false);
});

test("the receipt snapshots names and options for the kitchen", () => {
  const result = computeOrder(
    order([
      {
        productId: "alitas-8",
        qty: 1,
        selections: [
          { groupId: "salsa", optionId: "bbq", qty: 1 },
          { groupId: "alitas-extras", optionId: "papas", qty: 1 },
        ],
        note: "sin cebolla",
      },
    ]),
  );
  assert.ok(result.ok);
  const [line] = result.order.lines;
  assert.equal(line.productName, "Alitas x8");
  assert.equal(line.optionsLabel, "BBQ · Papas fritas");
  assert.equal(line.note, "sin cebolla");
});

test("order refs avoid visually ambiguous characters", () => {
  for (let i = 0; i < 200; i++) {
    const ref = makeOrderRef();
    assert.match(ref, /^DM-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}$/);
  }
});
