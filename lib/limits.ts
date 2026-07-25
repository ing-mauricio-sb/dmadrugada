/**
 * Domain limits, defined once.
 *
 * These used to be declared independently in three places — the cart store had
 * no cap, the storage schema allowed 50 per line and the order schema allowed
 * 20. The gap was reachable from the UI: the "+" button could take a line to 30,
 * which persisted fine and then failed at checkout with a raw validation error.
 * Past 50 it was worse — the whole cart failed to parse and silently emptied.
 */
export const LIMITS = {
  /** Units of one product in a single cart line. */
  MAX_LINE_QTY: 20,
  /** Repeats of one option inside a line, e.g. "2 × extra cheese". */
  MAX_OPTION_QTY: 10,
  /** Distinct lines in a cart. */
  MAX_CART_LINES: 50,
  /** Selected options attached to one line. */
  MAX_SELECTIONS_PER_LINE: 30,
  /** Kitchen note length. Matches the textarea's maxLength. */
  MAX_NOTE_LENGTH: 200,
} as const;
