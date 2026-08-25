/**
 * DOM layer of the voice highlight — the ONLY voice module that touches
 * `document`. Everything decidable without a DOM lives in `targets.ts`.
 *
 * Rules (doc 05 §5):
 * - Paint with ONE data attribute, never inline styles or Tailwind classes —
 *   those fight React's className on re-render.
 * - Exactly one highlight at a time.
 * - Clears after 8 s, on first pointerdown/keydown, on route change, on hangup.
 * - NEVER moves focus: stealing focus mid-TTS breaks screen readers and can
 *   close the product <dialog>.
 */

const ATTR = "data-voice-highlight";
const CLEAR_AFTER_MS = 8_000;

let current: HTMLElement | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;

function onUserInteraction() {
  clearHighlight();
}

export function clearHighlight(): void {
  if (timer !== undefined) {
    clearTimeout(timer);
    timer = undefined;
  }
  document.removeEventListener("pointerdown", onUserInteraction);
  document.removeEventListener("keydown", onUserInteraction);
  if (current) {
    current.removeAttribute(ATTR);
    current = null;
  }
}

export function paintHighlight(element: HTMLElement): void {
  clearHighlight();
  current = element;
  element.setAttribute(ATTR, "true");

  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  element.scrollIntoView({
    block: "center",
    behavior: reducedMotion ? "auto" : "smooth",
  });

  timer = setTimeout(clearHighlight, CLEAR_AFTER_MS);
  // The instant the user takes over, the assistant's finger leaves the screen.
  document.addEventListener("pointerdown", onUserInteraction, { once: true });
  document.addEventListener("keydown", onUserInteraction, { once: true });
}

/**
 * `offsetParent === null` is the classic visibility test but it FAILS for
 * position:fixed elements and everything inside a top-layer <dialog> — which
 * covers #cart-bar and the modifier groups of the product sheet, two targets
 * this layer must resolve. `checkVisibility()` handles those correctly.
 */
function isVisible(el: HTMLElement): boolean {
  if (typeof el.checkVisibility === "function") return el.checkVisibility();
  return el.offsetParent !== null;
}

/** First candidate that exists AND is actually visible. */
export function firstVisible(selectors: string[]): HTMLElement | null {
  for (const selector of selectors) {
    let matches: NodeListOf<Element>;
    try {
      matches = document.querySelectorAll(selector);
    } catch {
      continue; // malformed selector must degrade, never throw mid-call
    }
    for (const el of matches) {
      if (el instanceof HTMLElement && isVisible(el)) return el;
    }
  }
  return null;
}

/**
 * Waits for any candidate to appear and be visible: rAF + MutationObserver
 * with a hard budget. Menus render fast; anything over the budget means the
 * target is genuinely not on this screen.
 */
export function waitForElement(
  selectors: string[],
  budgetMs = 1_500,
): Promise<HTMLElement | null> {
  const found = firstVisible(selectors);
  if (found) return Promise.resolve(found);

  return new Promise((resolve) => {
    let done = false;
    const finish = (el: HTMLElement | null) => {
      if (done) return;
      done = true;
      observer.disconnect();
      clearTimeout(deadline);
      resolve(el);
    };

    const check = () => {
      const el = firstVisible(selectors);
      if (el) finish(el);
    };

    const observer = new MutationObserver(() =>
      requestAnimationFrame(check),
    );
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
    });

    const deadline = setTimeout(() => finish(null), budgetMs);
    requestAnimationFrame(check);
  });
}

/** The product sheet (or any modal) currently holding the page inert. */
export function openDialog(): HTMLDialogElement | null {
  return document.querySelector("dialog[open]");
}

/** Waits until no dialog is open and the scroll lock has released. */
export function waitForDialogClosed(budgetMs = 1_000): Promise<boolean> {
  if (!openDialog()) return Promise.resolve(true);
  return new Promise((resolve) => {
    const started = Date.now();
    const poll = () => {
      if (!openDialog()) return resolve(true);
      if (Date.now() - started > budgetMs) return resolve(false);
      requestAnimationFrame(poll);
    };
    poll();
  });
}

/** Waits for the App Router to land on the expected path. */
export function waitForPathname(
  expected: string,
  budgetMs = 3_000,
): Promise<boolean> {
  if (window.location.pathname === expected) return Promise.resolve(true);
  return new Promise((resolve) => {
    const started = Date.now();
    const poll = () => {
      if (window.location.pathname === expected) return resolve(true);
      if (Date.now() - started > budgetMs) return resolve(false);
      setTimeout(poll, 80);
    };
    poll();
  });
}

/** Browser CSS.escape with the pure fallback for odd embedders. */
export function cssEscape(value: string): string {
  if (typeof CSS !== "undefined" && typeof CSS.escape === "function") {
    return CSS.escape(value);
  }
  return value.replace(/[^a-zA-Z0-9_-]/g, (ch) => "\\" + ch);
}
