import { test } from "node:test";
import assert from "node:assert/strict";

import { lineKey } from "./line-key";
import {
  cartSubtotal,
  defaultSelections,
  formatDelta,
  formatPrice,
  soles,
  unitPrice,
  validateSelections,
} from "./pricing";
import { MENU, productById } from "./local-catalog";
import type { CartLine, Product, SelectedOption } from "./types";

// Run with: node --test --experimental-strip-types lib/catalog/catalog.test.ts

const alitas = productById("alitas-8")!;
const papaRellena = productById("papa-rellena")!;

// --------------------------------------------------------------- money

test("formatPrice renders whole soles without decimals", () => {
  assert.equal(formatPrice(1800), "S/ 18");
  assert.equal(formatPrice(1850), "S/ 18.50");
  assert.equal(formatPrice(0), "S/ 0");
});

test("formatDelta shows zero explicitly instead of an empty space", () => {
  assert.equal(formatDelta(0), "+S/ 0");
  assert.equal(formatDelta(500), "+S/ 5");
  assert.equal(formatDelta(-200), "−S/ 2");
});

test("integer cents avoid float drift that soles would introduce", () => {
  // A burger at S/12.10 plus a S/3.30 egg is S/15.40 — but not in float soles,
  // where it evaluates to 15.399999999999999 and formats as "S/ 15.40" while
  // comparing unequal to the server's total.
  const drifted = 12.1 + 3.3;
  assert.notEqual(drifted, 15.4);
  assert.equal(soles(12.1) + soles(3.3), 1540);

  // Same story accumulating sauces across a line.
  assert.notEqual(8.7 + 0.1, 8.8);
  assert.equal(soles(8.7) + soles(0.1), 880);
});

// ------------------------------------------------------------- pricing

test("unitPrice adds each selected option's delta", () => {
  const selections: SelectedOption[] = [
    { groupId: "salsa", optionId: "acevichada", qty: 1 }, // +2
    { groupId: "alitas-extras", optionId: "papas", qty: 1 }, // +5
  ];
  assert.equal(unitPrice(alitas, selections), soles(18 + 2 + 5));
});

test("unitPrice multiplies by the option quantity", () => {
  const burger = productById("hamburguesa-dmadrugada")!;
  const selections: SelectedOption[] = [
    { groupId: "burger-extras", optionId: "queso", qty: 2 }, // 3 x 2
  ];
  assert.equal(unitPrice(burger, selections), soles(14 + 6));
});

test("unitPrice ignores unknown selections instead of throwing", () => {
  // A cart restored from localStorage may reference options the POS removed.
  const stale: SelectedOption[] = [
    { groupId: "ya-no-existe", optionId: "tampoco", qty: 1 },
  ];
  assert.equal(unitPrice(alitas, stale), alitas.basePrice);
});

test("cartSubtotal sums line totals including quantity", () => {
  const lines: CartLine[] = [
    { key: "a", productId: "x", qty: 2, selections: [], unitPrice: soles(18) },
    { key: "b", productId: "y", qty: 1, selections: [], unitPrice: soles(5) },
  ];
  assert.equal(cartSubtotal(lines), soles(41));
});

// ------------------------------------------------------------ line key

test("lineKey is order-independent for the same selections", () => {
  const cheeseThenBacon: SelectedOption[] = [
    { groupId: "burger-extras", optionId: "queso", qty: 1 },
    { groupId: "burger-extras", optionId: "tocino", qty: 1 },
  ];
  const baconThenCheese: SelectedOption[] = [
    { groupId: "burger-extras", optionId: "tocino", qty: 1 },
    { groupId: "burger-extras", optionId: "queso", qty: 1 },
  ];
  assert.equal(
    lineKey("burger", cheeseThenBacon),
    lineKey("burger", baconThenCheese),
  );
});

test("lineKey separates different selections of the same product", () => {
  const withCheese = lineKey("alitas-8", [
    { groupId: "salsa", optionId: "bbq", qty: 1 },
    { groupId: "alitas-extras", optionId: "queso", qty: 1 },
  ]);
  const plain = lineKey("alitas-8", [
    { groupId: "salsa", optionId: "bbq", qty: 1 },
  ]);
  assert.notEqual(withCheese, plain);
});

test("lineKey treats option quantity as part of identity", () => {
  const one = lineKey("b", [{ groupId: "g", optionId: "queso", qty: 1 }]);
  const two = lineKey("b", [{ groupId: "g", optionId: "queso", qty: 2 }]);
  assert.notEqual(one, two);
});

test("lineKey treats the kitchen note as part of identity", () => {
  const plain = lineKey("alitas-8", []);
  const noted = lineKey("alitas-8", [], "sin cebolla");
  assert.notEqual(plain, noted);
  // Whitespace-only notes must not fragment the line.
  assert.equal(lineKey("alitas-8", [], "   "), plain);
});

// ---------------------------------------------------------- validation

test("a required group with nothing chosen fails validation", () => {
  const errors = validateSelections(alitas, []);
  assert.equal(errors.length, 1);
  assert.equal(errors[0].groupId, "salsa");
});

test("a satisfied required group passes", () => {
  const errors = validateSelections(alitas, [
    { groupId: "salsa", optionId: "bbq", qty: 1 },
  ]);
  assert.deepEqual(errors, []);
});

test("exceeding a group max fails validation", () => {
  const errors = validateSelections(alitas, [
    { groupId: "salsa", optionId: "bbq", qty: 1 },
    { groupId: "cremas", optionId: "mayonesa", qty: 1 },
    { groupId: "cremas", optionId: "ketchup", qty: 1 },
    { groupId: "cremas", optionId: "mostaza", qty: 1 },
    { groupId: "cremas", optionId: "aji", qty: 1 },
  ]);
  assert.equal(errors.length, 1);
  assert.equal(errors[0].groupId, "cremas");
});

test("exceeding maxPerLine on a single option fails validation", () => {
  const burger = productById("hamburguesa-dmadrugada")!;
  const errors = validateSelections(burger, [
    { groupId: "burger-extras", optionId: "queso", qty: 3 }, // maxPerLine 2
  ]);
  assert.equal(errors.length, 1);
});

test("choosing a sold-out option fails validation", () => {
  const soldOut: Product = {
    id: "p",
    categoryId: "c",
    name: "P",
    desc: "",
    basePrice: soles(10),
    groups: [
      {
        id: "g",
        label: "G",
        min: 1,
        max: 1,
        options: [
          { id: "a", label: "A", priceDelta: 0, available: false },
          { id: "b", label: "B", priceDelta: 0 },
        ],
      },
    ],
  };
  const errors = validateSelections(soldOut, [
    { groupId: "g", optionId: "a", qty: 1 },
  ]);
  assert.equal(errors.length, 1);
});

test("a product with no groups needs no selections", () => {
  assert.deepEqual(validateSelections(papaRellena, []), []);
});

test("a selection from another product's group is rejected", () => {
  // Regression: validating by walking only the product's own groups let this
  // through, because a foreign groupId matches no iteration at all.
  const errors = validateSelections(alitas, [
    { groupId: "salsa", optionId: "bbq", qty: 1 },
    { groupId: "burger-extras", optionId: "tocino", qty: 1 },
  ]);
  assert.equal(errors.length, 1);
  assert.equal(errors[0].groupId, "burger-extras");
});

test("an unknown option inside a real group is rejected", () => {
  const errors = validateSelections(alitas, [
    { groupId: "salsa", optionId: "salsa-inventada", qty: 1 },
  ]);
  assert.equal(errors.length, 1);
});

test("a product with no groups rejects any selection at all", () => {
  const errors = validateSelections(papaRellena, [
    { groupId: "lo-que-sea", optionId: "x", qty: 1 },
  ]);
  assert.equal(errors.length, 1);
});

// ------------------------------------------------------------ defaults

test("defaultSelections pre-picks required single-choice groups", () => {
  const defaults = defaultSelections(alitas);
  assert.equal(defaults.length, 1);
  assert.equal(defaults[0].groupId, "salsa");
  // ...which means the sheet opens already valid.
  assert.deepEqual(validateSelections(alitas, defaults), []);
});

test("defaultSelections skips sold-out options", () => {
  const product: Product = {
    id: "p",
    categoryId: "c",
    name: "P",
    desc: "",
    basePrice: 0,
    groups: [
      {
        id: "g",
        label: "G",
        min: 1,
        max: 1,
        options: [
          { id: "a", label: "A", priceDelta: 0, available: false },
          { id: "b", label: "B", priceDelta: 0 },
        ],
      },
    ],
  };
  assert.equal(defaultSelections(product)[0].optionId, "b");
});

// ------------------------------------------------------- catalog sanity

test("every product belongs to a declared category", () => {
  const ids = new Set(MENU.categories.map((c) => c.id));
  for (const p of MENU.products) {
    assert.ok(ids.has(p.categoryId), `${p.id} → categoría ${p.categoryId}`);
  }
});

test("product ids are unique", () => {
  const ids = MENU.products.map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length);
});

test("option ids are unique within each group", () => {
  for (const p of MENU.products) {
    for (const g of p.groups ?? []) {
      const ids = g.options.map((o) => o.id);
      assert.equal(new Set(ids).size, ids.length, `${p.id}/${g.id}`);
    }
  }
});

test("every group is satisfiable: min <= max <= available options", () => {
  for (const p of MENU.products) {
    for (const g of p.groups ?? []) {
      assert.ok(g.min <= g.max, `${p.id}/${g.id}: min > max`);
      const usable = g.options.filter((o) => o.available !== false).length;
      assert.ok(g.min <= usable, `${p.id}/${g.id}: min > opciones disponibles`);
    }
  }
});

test("every product in the catalog opens in a valid default state", () => {
  for (const p of MENU.products) {
    assert.deepEqual(
      validateSelections(p, defaultSelections(p)),
      [],
      `${p.id} abre inválido`,
    );
  }
});
