import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { TARGET_IDS } from "./targets";
import { TOOL_NAMES, toolArgSchemas, toolDefinitions } from "./schemas";

describe("tool schemas", () => {
  it("exactly the seven MVP client tools — and never a submit/confirm tool", () => {
    assert.deepEqual(
      [...TOOL_NAMES].sort(),
      [
        "add_to_cart",
        "change_cart_line",
        "escalate_to_human",
        "open_product",
        "read_cart",
        "search_menu",
        "show_on_screen",
      ],
    );
    // The rule is absence of capability, not prompt obedience: no tool whose
    // name suggests confirming, submitting or paying may ever exist here.
    for (const name of TOOL_NAMES) {
      assert.doesNotMatch(name, /submit|confirm|pay|order_create|checkout/);
    }
  });

  it("show_on_screen's target enum IS the target registry — no drift possible", () => {
    const def = toolDefinitions().find((d) => d.name === "show_on_screen");
    const props = def?.parameters.properties as Record<
      string,
      { enum?: string[] }
    >;
    assert.deepEqual(props.target.enum, TARGET_IDS);
  });

  it("emits only schema keywords the ElevenLabs API accepts (verified live)", () => {
    // The API 422s (`extra_forbidden`) on anything outside this allowlist —
    // additionalProperties and maxItems both bounced in production. Unknown-
    // arg rejection and numeric caps still happen in the Zod parse inside
    // each handler; the transport schema only guides the model.
    const ALLOWED = new Set([
      "type",
      "description",
      "properties",
      "required",
      "items",
      "enum",
      "maxLength",
    ]);
    const badKeys = (node: unknown, path: string): string[] => {
      if (node === null || typeof node !== "object" || Array.isArray(node)) return [];
      return Object.entries(node).flatMap(([key, value]) => {
        if (!ALLOWED.has(key)) return [`${path}.${key}`];
        if (key === "properties" && value && typeof value === "object") {
          return Object.entries(value).flatMap(([prop, schema]) =>
            badKeys(schema, `${path}.properties.${prop}`),
          );
        }
        if (key === "items") return badKeys(value, `${path}.items`);
        return [];
      });
    };
    for (const def of toolDefinitions()) {
      assert.equal(def.parameters.type, "object");
      assert.deepEqual(badKeys(def.parameters, def.name), []);
      assert.ok(def.description.length > 20, `${def.name} needs a real description`);
    }
  });

  it("caps spoken quantity at 10 even though the store allows 20", () => {
    assert.equal(
      toolArgSchemas.add_to_cart.safeParse({
        productId: "alitas-8",
        cantidad: 20,
      }).success,
      false,
    );
    assert.equal(
      toolArgSchemas.add_to_cart.safeParse({
        productId: "alitas-8",
        cantidad: 2,
      }).success,
      true,
    );
  });

  it("rejects unknown args instead of passing them through", () => {
    assert.equal(
      toolArgSchemas.show_on_screen.safeParse({
        target: "producto",
        selector: "input[name=phone]",
      }).success,
      false,
    );
  });

  it("change_cart_line demands position and action, nothing implicit", () => {
    assert.equal(
      toolArgSchemas.change_cart_line.safeParse({ posicion: 1 }).success,
      false,
    );
    assert.equal(
      toolArgSchemas.change_cart_line.safeParse({
        posicion: 1,
        accion: "quitar",
        producto_esperado: "Alitas x8",
      }).success,
      true,
    );
  });
});
