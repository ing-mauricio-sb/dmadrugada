import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { resolveProduct } from "./product-lookup";

describe("resolveProduct", () => {
  it("exact catalog id wins", () => {
    assert.equal(resolveProduct("alitas-8")?.id, "alitas-8");
  });

  it("spoken name resolves, accent- and case-insensitive", () => {
    assert.equal(resolveProduct("Alitas x8")?.id, "alitas-8");
    assert.equal(resolveProduct("chaufa de pollo")?.id, "chaufa-pollo");
    assert.equal(resolveProduct("CHICHA MORADA")?.id, "chicha");
  });

  it("unique containment resolves; ambiguity refuses to guess", () => {
    // Only one product contains "aeropuerto".
    assert.equal(resolveProduct("el aeropuerto")?.id, "aeropuerto");
    // "chaufa" matches chaufa-pollo AND chaufa-mixto → must return nothing.
    assert.equal(resolveProduct("chaufa"), undefined);
  });

  it("garbage stays garbage", () => {
    assert.equal(resolveProduct("sushi de dragón azul"), undefined);
    assert.equal(resolveProduct(""), undefined);
    assert.equal(resolveProduct(undefined), undefined);
  });
});
