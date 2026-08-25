import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { MENU } from "@/lib/catalog/local-catalog";
import { menuDigest } from "./menu-digest";
import { MENU_DIGEST_SNAPSHOT } from "./menu-digest.snapshot";

describe("menu digest (anti-drift)", () => {
  it("matches the committed snapshot EXACTLY — a price change without `npm run voice:digest` must fail here", () => {
    assert.equal(menuDigest(MENU), MENU_DIGEST_SNAPSHOT);
  });

  it("speaks prices, never digits", () => {
    // Any digit in the digest's PRICE means it leaked unformatted. Names
    // ("Alitas x8") and the [id: …] bracket legitimately carry digits, so
    // scan only the segment between the id bracket and the first period.
    for (const line of menuDigest(MENU).split("\n")) {
      if (!line.startsWith("- ")) continue;
      const priceSegment = line.slice(line.indexOf("]: ") + 3).split(".")[0];
      assert.doesNotMatch(
        priceSegment,
        /\d/,
        `price segment contains digits: "${priceSegment}"`,
      );
    }
  });

  it("every product appears once, carrying its tool id", () => {
    const digest = menuDigest(MENU);
    for (const product of MENU.products) {
      assert.ok(
        digest.includes(`- ${product.name} [id: ${product.id}]:`),
        `${product.name} missing its [id: ${product.id}] line`,
      );
    }
  });

  it("names required groups so the agent asks before adding", () => {
    const digest = menuDigest(MENU);
    // Alitas x8 has a required "Elige tu salsa" group.
    const alitasLine = digest
      .split("\n")
      .find((l) => l.startsWith("- Alitas x8"));
    assert.ok(alitasLine?.includes("se elige: elige tu salsa"));
  });

  it("stays inside the token budget that keeps latency down", () => {
    // The whole point of a digest is ~2 KB in the prompt, not the 6 KB of a
    // full modifier dump. Growing past this means rethinking, not committing.
    assert.ok(menuDigest(MENU).length < 4000);
  });
});
