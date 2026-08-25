import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  numberWords,
  speakDelta,
  speakDuration,
  speakList,
  speakPrice,
  speakRef,
} from "./speech";

describe("speakPrice", () => {
  it("whole soles", () => {
    assert.equal(speakPrice(1800), "dieciocho soles");
    assert.equal(speakPrice(4200), "cuarenta y dos soles");
    assert.equal(speakPrice(1500), "quince soles");
  });

  it("soles with céntimos", () => {
    assert.equal(speakPrice(1850), "dieciocho soles con cincuenta");
    assert.equal(speakPrice(105), "un sol con cinco");
  });

  it("singular: exactly one sol", () => {
    assert.equal(speakPrice(100), "un sol");
  });

  it("apocope before the noun: 21 and 31 soles", () => {
    assert.equal(speakPrice(2100), "veintiún soles");
    assert.equal(speakPrice(3100), "treinta y un soles");
  });

  it("zero is explicit, not empty", () => {
    assert.equal(speakPrice(0), "cero soles");
  });

  it("hundreds read naturally", () => {
    assert.equal(speakPrice(10000), "cien soles");
    assert.equal(speakPrice(15250), "ciento cincuenta y dos soles con cincuenta");
  });
});

describe("speakDelta", () => {
  it("zero delta is empty — the caller says 'sin costo'", () => {
    assert.equal(speakDelta(0), "");
  });

  it("positive and negative deltas", () => {
    assert.equal(speakDelta(200), "dos soles más");
    assert.equal(speakDelta(-100), "un sol menos");
  });
});

describe("speakDuration", () => {
  it("hours and minutes read naturally, never abbreviated", () => {
    assert.equal(speakDuration(540), "nueve horas");
    assert.equal(speakDuration(135), "dos horas y quince minutos");
    assert.equal(speakDuration(40), "cuarenta minutos");
    assert.equal(speakDuration(60), "una hora");
    assert.equal(speakDuration(61), "una hora y un minuto");
    assert.equal(speakDuration(1), "un minuto");
  });

  it("feminine agreement for hours", () => {
    assert.equal(speakDuration(21 * 60), "veintiuna horas");
  });
});

describe("speakList", () => {
  it("joins naturally at every length", () => {
    assert.equal(speakList([]), "");
    assert.equal(speakList(["BBQ"]), "BBQ");
    assert.equal(speakList(["BBQ", "Buffalo"]), "BBQ y Buffalo");
    assert.equal(
      speakList(["BBQ", "Buffalo", "Acevichada"]),
      "BBQ, Buffalo y Acevichada",
    );
  });
});

describe("speakRef", () => {
  it("spells out an order ref with pauses, hyphen silent", () => {
    assert.equal(speakRef("DM-7GHK"), "de, eme, siete, ge, hache, ka");
  });

  it("covers the full ref alphabet without crashing", () => {
    // makeOrderRef's alphabet (no 0/1/I/O — visually ambiguous).
    const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
    const spoken = speakRef(alphabet);
    assert.equal(spoken.split(", ").length, alphabet.length);
  });
});

describe("numberWords", () => {
  it("irregular teens and twenties keep their accents", () => {
    assert.equal(numberWords(16), "dieciséis");
    assert.equal(numberWords(22), "veintidós");
    assert.equal(numberWords(26), "veintiséis");
  });

  it("compound tens and hundreds", () => {
    assert.equal(numberWords(31), "treinta y uno");
    assert.equal(numberWords(100), "cien");
    assert.equal(numberWords(101), "ciento uno");
    assert.equal(numberWords(999), "novecientos noventa y nueve");
  });
});
