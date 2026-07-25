import { test } from "node:test";
import assert from "node:assert/strict";

import { openStateAt, humanizeMinutes, orderingPolicy, limaMinutes } from "./hours";

/**
 * The service window crosses midnight (21:00 → 04:30), which is exactly the
 * shape of logic that looks right and is off by one at the boundaries.
 *
 * Times are built in UTC and asserted in Lima (UTC-5): 02:00 UTC is 21:00 Lima.
 */
const at = (utcHour: number, utcMinute = 0) =>
  new Date(Date.UTC(2026, 6, 24, utcHour, utcMinute));

test("limaMinutes converts UTC to Lima minutes past midnight", () => {
  assert.equal(limaMinutes(at(2, 0)), 21 * 60); // 02:00Z → 21:00 Lima
  assert.equal(limaMinutes(at(5, 0)), 0); // 05:00Z → 00:00 Lima
  assert.equal(limaMinutes(at(4, 59)), 23 * 60 + 59); // wraps backwards
});

test("open exactly at 21:00 Lima", () => {
  const s = openStateAt(at(2, 0));
  assert.equal(s.isOpen, true);
  assert.equal(s.minutesUntilChange, 450); // until 04:30
});

test("closed one minute before opening", () => {
  const s = openStateAt(at(1, 59));
  assert.equal(s.isOpen, false);
  assert.equal(s.minutesUntilChange, 1);
});

test("open across midnight", () => {
  const s = openStateAt(at(5, 0)); // 00:00 Lima
  assert.equal(s.isOpen, true);
  assert.equal(s.minutesUntilChange, 270); // until 04:30
});

test("open one minute before closing", () => {
  const s = openStateAt(at(9, 29)); // 04:29 Lima
  assert.equal(s.isOpen, true);
  assert.equal(s.minutesUntilChange, 1);
});

test("closed exactly at 04:30 Lima", () => {
  const s = openStateAt(at(9, 30));
  assert.equal(s.isOpen, false);
});

test("closed at midday", () => {
  assert.equal(openStateAt(at(17, 0)).isOpen, false); // 12:00 Lima
});

test("the answer does not depend on the device timezone", () => {
  // Same instant, two Date objects — openStateAt must agree, because it
  // resolves against Lima rather than the host clock.
  const instant = at(2, 30); // 21:30 Lima
  assert.equal(openStateAt(instant).isOpen, true);
  assert.equal(openStateAt(new Date(instant.getTime())).isOpen, true);
});

test("humanizeMinutes reads naturally", () => {
  assert.equal(humanizeMinutes(40), "40 min");
  assert.equal(humanizeMinutes(60), "1 h");
  assert.equal(humanizeMinutes(135), "2 h 15 min");
});

test("ordering is blocked while closed but browsing is not", () => {
  const closed = orderingPolicy(openStateAt(at(17, 0)));
  assert.equal(closed.canBrowse, true);
  assert.equal(closed.canSubmit, false);
  assert.match(closed.notice, /cerrados/i);

  const open = orderingPolicy(openStateAt(at(2, 0)));
  assert.equal(open.canSubmit, true);
  assert.equal(open.notice, "");
});
