import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

import { loadCart, saveCart, clearStoredCart } from "./persistence";
import { lineKey } from "@/lib/catalog/line-key";
import { LIMITS } from "@/lib/limits";

const KEY = "dmadrugada-cart-v2";

/** Minimal localStorage stand-in; `loadCart` only needs get/set/remove. */
class MemoryStorage {
  private data = new Map<string, string>();
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, v);
  }
  removeItem(k: string) {
    this.data.delete(k);
  }
}

beforeEach(() => {
  // @ts-expect-error — test double for the browser globals
  globalThis.window = { localStorage: new MemoryStorage() };
});

const seed = (value: unknown) =>
  window.localStorage.setItem(KEY, JSON.stringify(value));

const validLine = {
  key: "k",
  productId: "chicha",
  qty: 1,
  selections: [],
  unitPrice: 600,
};

test("an empty store yields an empty cart", () => {
  assert.deepEqual(loadCart(), []);
});

test("valid lines round-trip, with the key normalised", () => {
  saveCart([validLine]);
  const [loaded] = loadCart();
  // Everything survives except the key, which is always recomputed from the
  // line's own contents so the format can evolve without stranding old carts.
  assert.deepEqual(
    { ...loaded, key: undefined },
    { ...validLine, key: undefined },
  );
  assert.equal(loaded.key, lineKey(validLine.productId, validLine.selections));
});

test("a corrupt line is dropped and the rest survives", () => {
  // Regression: validating the array as a whole meant one bad line — say, a
  // leftover from an older schema — threw away the customer's entire order.
  // Distinct products so the survivors stay distinct after key recomputation.
  seed([
    { ...validLine, key: "good-1", productId: "chicha" },
    { ...validLine, key: "bad", productId: "agua", qty: "no-es-numero" },
    { ...validLine, key: "good-2", productId: "royal" },
  ]);
  const loaded = loadCart();
  assert.equal(loaded.length, 2);
  assert.deepEqual(
    loaded.map((l) => l.productId),
    ["chicha", "royal"],
  );
});

test("a line above the quantity cap is dropped, not silently trusted", () => {
  seed([
    { ...validLine, key: "over", productId: "agua", qty: LIMITS.MAX_LINE_QTY + 1 },
    { ...validLine, key: "fine", productId: "chicha" },
  ]);
  const loaded = loadCart();
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0].productId, "chicha");
});

test("malformed JSON yields an empty cart instead of throwing", () => {
  window.localStorage.setItem(KEY, "{not json");
  assert.deepEqual(loadCart(), []);
});

test("a non-array payload yields an empty cart", () => {
  seed({ sneaky: true });
  assert.deepEqual(loadCart(), []);
});

test("the number of lines is capped", () => {
  // Distinct productIds, because identical lines would (correctly) merge on
  // load and never reach the cap.
  seed(
    Array.from({ length: LIMITS.MAX_CART_LINES + 10 }, (_, i) => ({
      ...validLine,
      key: `k${i}`,
      productId: `producto-${i}`,
    })),
  );
  assert.equal(loadCart().length, LIMITS.MAX_CART_LINES);
});

test("clearing empties the store", () => {
  saveCart([validLine]);
  clearStoredCart();
  assert.deepEqual(loadCart(), []);
});

test("keys stored in an older format are recomputed on load", () => {
  // A stored cart outlives deploys. When lineKey's format changed, existing
  // lines kept their old key and stopped matching newly added ones — the same
  // dish with the same options refused to merge and showed up twice.
  const stale = {
    key: "alitas-8#salsa:bbq:1#", // pre-JSON format
    productId: "alitas-8",
    qty: 1,
    selections: [{ groupId: "salsa", optionId: "bbq", qty: 1 }],
    unitPrice: 1800,
  };
  seed([stale]);

  const [line] = loadCart();
  assert.equal(line.key, lineKey("alitas-8", stale.selections));
  assert.notEqual(line.key, stale.key);
});

test("lines that collapse to the same key after recompute are merged", () => {
  // What a cart looks like mid-migration: one old-format line and one new,
  // both describing the identical dish.
  seed([
    {
      key: "alitas-8#salsa:bbq:1#",
      productId: "alitas-8",
      qty: 1,
      selections: [{ groupId: "salsa", optionId: "bbq", qty: 1 }],
      unitPrice: 1800,
    },
    {
      key: lineKey("alitas-8", [
        { groupId: "salsa", optionId: "bbq", qty: 1 },
      ]),
      productId: "alitas-8",
      qty: 2,
      selections: [{ groupId: "salsa", optionId: "bbq", qty: 1 }],
      unitPrice: 1800,
    },
  ]);

  const loaded = loadCart();
  assert.equal(loaded.length, 1, "deben fusionarse en una sola línea");
  assert.equal(loaded[0].qty, 3);
});

test("different configurations of one dish stay separate", () => {
  const bbq = [{ groupId: "salsa", optionId: "bbq", qty: 1 }];
  const buffalo = [{ groupId: "salsa", optionId: "buffalo", qty: 1 }];
  seed([
    { key: "x", productId: "alitas-8", qty: 1, selections: bbq, unitPrice: 1800 },
    { key: "y", productId: "alitas-8", qty: 1, selections: buffalo, unitPrice: 1800 },
  ]);
  assert.equal(loadCart().length, 2);
});
