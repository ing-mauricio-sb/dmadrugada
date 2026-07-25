import { test } from "node:test";
import assert from "node:assert/strict";

import {
  SERVICE_AREAS,
  areaById,
  defaultArea,
  etaText,
} from "./service-areas";
import { openStateAt } from "./hours";

/**
 * These lock in the assumptions the header and the schedule sheet rely on, so
 * adding a second city cannot silently break either.
 */

test("there is at least one live service area", () => {
  assert.ok(SERVICE_AREAS.some((a) => a.live));
});

test("area ids are unique", () => {
  const ids = SERVICE_AREAS.map((a) => a.id);
  assert.equal(new Set(ids).size, ids.length);
});

test("the default area resolves", () => {
  assert.ok(defaultArea());
  assert.equal(defaultArea().id, "chiclayo");
});

test("every area has usable hours and a delivery estimate", () => {
  for (const area of SERVICE_AREAS) {
    assert.ok(area.opensMinutes >= 0 && area.opensMinutes < 1440, area.id);
    assert.ok(area.closesMinutes >= 0 && area.closesMinutes < 1440, area.id);
    assert.ok(area.eta.min > 0 && area.eta.max >= area.eta.min, area.id);
    assert.ok(area.zones.length > 0, `${area.id} sin zonas`);
  }
});

test("etaText spells out the unit", () => {
  assert.equal(etaText(defaultArea()), "25 – 40 minutos");
});

test("open state is computed per area, not globally", () => {
  // A hypothetical daytime city must read as open at midday, when the
  // late-night one is closed. Proves the hours are not hardcoded.
  const daytime = {
    opensMinutes: 8 * 60,
    closesMinutes: 20 * 60,
  };
  const midday = new Date(Date.UTC(2026, 6, 24, 17, 0)); // 12:00 Lima

  assert.equal(openStateAt(midday, daytime).isOpen, true);
  assert.equal(openStateAt(midday, defaultArea()).isOpen, false);
});

test("an unknown area id returns undefined rather than throwing", () => {
  assert.equal(areaById("no-existe"), undefined);
});
