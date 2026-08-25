import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  TARGETS,
  TARGET_IDS,
  cssEscapeFallback,
  isTargetId,
  type VoiceContext,
} from "./targets";

const esc = cssEscapeFallback;

function ctx(overrides: Partial<VoiceContext> = {}): VoiceContext {
  return {
    route: "menu",
    cartCount: 2,
    canSubmit: true,
    isOpen: true,
    minutesUntilChange: 120,
    isDesktop: false,
    ...overrides,
  };
}

describe("target registry", () => {
  it("every target resolves to something: selector or candidates", () => {
    for (const id of TARGET_IDS) {
      const spec = TARGETS[id];
      const hasSelector = "selector" in spec && typeof spec.selector === "function";
      const hasCandidates =
        "candidates" in spec && (spec.candidates?.length ?? 0) > 0;
      assert.ok(
        hasSelector || hasCandidates,
        `${id} has neither selector nor candidates`,
      );
    }
  });

  it("parameterised targets declare what they need", () => {
    assert.equal(TARGETS.producto.needs, "product");
    assert.equal(TARGETS.categoria.needs, "category");
  });

  it("an unknown target id is rejected, never resolved", () => {
    assert.equal(isTargetId("submit_order"), false);
    assert.equal(isTargetId("__proto__"), false);
    assert.equal(isTargetId("producto"), true);
  });

  it("a productId not in the catalog yields null", () => {
    assert.equal(TARGETS.producto.selector("no-existe", esc), null);
    assert.equal(TARGETS.producto.selector(undefined, esc), null);
  });

  it("a real productId builds a data-attribute selector", () => {
    assert.equal(
      TARGETS.producto.selector("alitas-8", esc),
      '[data-product-id="alitas-8"]',
    );
  });

  it("a spoken product NAME resolves to the catalog id, never to raw input", () => {
    // The model often sends what it just said instead of the id. The selector
    // that reaches the DOM is always built from the resolved catalog id.
    assert.equal(
      TARGETS.producto.selector("Alitas x8", esc),
      '[data-product-id="alitas-8"]',
    );
  });

  it("the escaper is actually applied to the model-supplied id", () => {
    // No hostile id can pass productById(), so inject a spy to prove the
    // pipeline escapes whatever it is given.
    let received: string | null = null;
    const spy = (s: string) => {
      received = s;
      return esc(s);
    };
    TARGETS.producto.selector("alitas-8", spy);
    assert.equal(received, "alitas-8");
  });

  it("cssEscapeFallback neutralises selector metacharacters", () => {
    assert.equal(esc('a"] , [x'), 'a\\"\\]\\ \\,\\ \\[x');
  });

  it("an unknown categoryId yields null; a real one targets its section", () => {
    // Category ids come from a closed set, so its selector never needs `esc`.
    assert.equal(TARGETS.categoria.selector("sushi"), null);
    assert.equal(TARGETS.categoria.selector("alitas"), "#cat-alitas");
  });
});

describe("guards", () => {
  it("pedido blocks on empty cart and does not navigate", () => {
    assert.deepEqual(TARGETS.pedido.guard(ctx({ cartCount: 0 })), {
      motivo: "carrito_vacio",
    });
    assert.equal(TARGETS.pedido.guard(ctx()), null);
  });

  it("boton_confirmar blocks when the kitchen is closed, with SPOKEN detail", () => {
    const blocked = TARGETS.boton_confirmar.guard(
      ctx({ canSubmit: false, isOpen: false, minutesUntilChange: 135 }),
    );
    assert.equal(blocked?.motivo, "local_cerrado");
    // Pronounced verbatim by the agent: words, never "2 h 15 min".
    assert.equal(blocked?.dato, "abre en dos horas y quince minutos");
  });

  it("empty cart wins over closed shop — the first thing to fix", () => {
    const blocked = TARGETS.boton_confirmar.guard(
      ctx({ cartCount: 0, canSubmit: false }),
    );
    assert.equal(blocked?.motivo, "carrito_vacio");
  });

  it("pedido resolves to a different screen per breakpoint", () => {
    assert.equal(TARGETS.pedido.resolveRoute(ctx({ isDesktop: true })), "checkout");
    assert.equal(TARGETS.pedido.resolveRoute(ctx({ isDesktop: false })), "carrito");
  });
});
