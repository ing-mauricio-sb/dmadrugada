import type { Money } from "@/lib/catalog/types";

/**
 * Spoken-Spanish formatting for the voice assistant.
 *
 * The LLM never receives an amount as digits: every price crosses the tool
 * boundary already written out ("dieciocho soles con cincuenta"), so the model
 * cannot read "S/ 18.50" as "dieciocho punto cinco cero soles" or do its own
 * arithmetic. `formatPrice` remains the screen formatter; this module is its
 * voice twin, and the ONLY source of `_hablado` fields.
 *
 * Pure module — no React, no DOM — so it runs under `node --test`.
 */

const UNITS = [
  "cero",
  "uno",
  "dos",
  "tres",
  "cuatro",
  "cinco",
  "seis",
  "siete",
  "ocho",
  "nueve",
  "diez",
  "once",
  "doce",
  "trece",
  "catorce",
  "quince",
  "dieciséis",
  "diecisiete",
  "dieciocho",
  "diecinueve",
  "veinte",
  "veintiuno",
  "veintidós",
  "veintitrés",
  "veinticuatro",
  "veinticinco",
  "veintiséis",
  "veintisiete",
  "veintiocho",
  "veintinueve",
];

const TENS = [
  "",
  "",
  "veinte",
  "treinta",
  "cuarenta",
  "cincuenta",
  "sesenta",
  "setenta",
  "ochenta",
  "noventa",
];

const HUNDREDS = [
  "",
  "ciento",
  "doscientos",
  "trescientos",
  "cuatrocientos",
  "quinientos",
  "seiscientos",
  "setecientos",
  "ochocientos",
  "novecientos",
];

/** Cardinal number in Spanish words. Covers 0–999,999 — far beyond any cart. */
export function numberWords(n: number): string {
  const value = Math.floor(Math.abs(n));

  if (value < 30) return UNITS[value];
  if (value < 100) {
    const tens = Math.floor(value / 10);
    const unit = value % 10;
    return unit === 0 ? TENS[tens] : `${TENS[tens]} y ${UNITS[unit]}`;
  }
  if (value === 100) return "cien";
  if (value < 1000) {
    const rest = value % 100;
    const hundreds = HUNDREDS[Math.floor(value / 100)];
    return rest === 0 ? hundreds : `${hundreds} ${numberWords(rest)}`;
  }
  const thousands = Math.floor(value / 1000);
  const rest = value % 1000;
  const head =
    thousands === 1 ? "mil" : `${apocopate(numberWords(thousands))} mil`;
  return rest === 0 ? head : `${head} ${numberWords(rest)}`;
}

/**
 * "uno" → "un" before a masculine noun: "veintiún soles", "treinta y un
 * soles". The accent shift in "veintiún" is deliberate — TTS pronounces the
 * unaccented form wrong.
 */
function apocopate(words: string): string {
  if (words.endsWith("veintiuno")) return words.replace(/veintiuno$/, "veintiún");
  if (words.endsWith("uno")) return words.replace(/uno$/, "un");
  return words;
}

/**
 * Money in céntimos → spoken soles.
 *
 *   1800 → "dieciocho soles"
 *   1850 → "dieciocho soles con cincuenta"
 *    100 → "un sol"
 *      0 → "cero soles"
 */
export function speakPrice(cents: Money): string {
  const value = Math.max(0, Math.floor(cents));
  const soles = Math.floor(value / 100);
  const centimos = value % 100;

  const wholePart =
    soles === 1 ? "un sol" : `${apocopate(numberWords(soles))} soles`;

  return centimos === 0 ? wholePart : `${wholePart} con ${numberWords(centimos)}`;
}

/**
 * A price DIFFERENCE, for modifier options. Zero returns "" on purpose: the
 * spec says a free option is described as "sin costo" by the caller, never as
 * "cero soles más".
 */
export function speakDelta(cents: Money): string {
  if (cents === 0) return "";
  if (cents > 0) return `${speakPrice(cents)} más`;
  return `${speakPrice(-cents)} menos`;
}

/**
 * Duration for the EAR: "nueve horas", "dos horas y quince minutos",
 * "cuarenta minutos". `humanizeMinutes` ("9 h") is the SCREEN twin — letting
 * it leak into speech makes the TTS read "nueve hache".
 */
export function speakDuration(totalMinutes: number): string {
  const total = Math.max(0, Math.floor(totalMinutes));
  const hours = Math.floor(total / 60);
  const minutes = total % 60;

  const minutePart =
    minutes === 1 ? "un minuto" : `${numberWords(minutes)} minutos`;
  if (hours === 0) return minutePart;

  // "hora" is feminine: 1 → "una", 21 → "veintiuna" (our range never exceeds 24).
  const hourWords =
    hours === 1 ? "una" : hours === 21 ? "veintiuna" : numberWords(hours);
  const hourPart = `${hourWords} ${hours === 1 ? "hora" : "horas"}`;

  return minutes === 0 ? hourPart : `${hourPart} y ${minutePart}`;
}

/** "a" · "a y b" · "a, b y c" — natural spoken enumeration. */
export function speakList(items: string[]): string {
  const parts = items.filter(Boolean);
  if (parts.length === 0) return "";
  if (parts.length === 1) return parts[0];
  return `${parts.slice(0, -1).join(", ")} y ${parts[parts.length - 1]}`;
}

const LETTER_NAMES: Record<string, string> = {
  A: "a",
  B: "be",
  C: "ce",
  D: "de",
  E: "e",
  F: "efe",
  G: "ge",
  H: "hache",
  I: "i",
  J: "jota",
  K: "ka",
  L: "ele",
  M: "eme",
  N: "ene",
  Ñ: "eñe",
  O: "o",
  P: "pe",
  Q: "cu",
  R: "erre",
  S: "ese",
  T: "te",
  U: "u",
  V: "uve",
  W: "doble ve",
  X: "equis",
  Y: "ye",
  Z: "zeta",
};

/**
 * Order ref spelled out for TTS: "DM-7GHK" → "de eme, siete, ge, hache, ka".
 * Commas force the pauses that make a code intelligible over the phone. The
 * ideal is not to say refs at all (highlight them instead); this is the
 * fallback the server sends as `ref_hablado`, never the model improvising.
 */
export function speakRef(ref: string): string {
  const parts: string[] = [];
  for (const char of ref.toUpperCase()) {
    if (char >= "0" && char <= "9") parts.push(numberWords(Number(char)));
    else if (LETTER_NAMES[char]) parts.push(LETTER_NAMES[char]);
    // separators (the hyphen) are silent
  }
  return parts.join(", ");
}
