import type { ToolName } from "./schemas";

/**
 * The imperative bridge between the voice SDK and React.
 *
 * The SDK registers client tools ONCE at session start, but this cart store's
 * `setQty`/`remove` change identity on every mutation (store.tsx:145 — they
 * depend on `lines`). Capturing them at start would have the agent operating
 * on a ten-minute-old cart. So: the SDK gets STABLE wrappers that call
 * `invoke()`, and VoiceProvider re-registers fresh handlers on every render
 * via a dependency-less useEffect. No SDK import, no React import — this
 * module is also the provider-portability cut: swapping ElevenLabs for Vapi
 * touches the adapter, never this file or the handlers.
 */

export type ToolResult = Record<string, unknown>;

type Handler = (args: unknown) => Promise<ToolResult> | ToolResult;
type Handlers = Partial<Record<ToolName, Handler>>;

let handlers: Handlers | null = null;

export function registerHandlers(next: Handlers): void {
  handlers = next;
}

export function clearHandlers(): void {
  handlers = null;
}

/**
 * Degrades, never throws: an unknown or not-yet-wired tool answers with an
 * estado the prompt teaches the agent to relay ("se nos quemó algo acá") —
 * a thrown exception would kill the call instead.
 */
export async function invoke(name: ToolName, args: unknown): Promise<ToolResult> {
  const handler = handlers?.[name];
  if (!handler) return { ok: false, estado: "no_disponible" };
  try {
    return await handler(args);
  } catch {
    return { ok: false, estado: "error_interno" };
  }
}

// ---------------------------------------------------------------------------
// UI hooks: things only a mounted component knows how to do (write into the
// menu search box's React state, open the product sheet). Components register
// on mount and unregister on unmount; handlers read them at invoke time.
// ---------------------------------------------------------------------------

export type UiHooks = {
  /** Writes the menu search query through React state — never the DOM. */
  setMenuQuery?: (query: string) => void;
  getMenuQuery?: () => string;
  /** Opens the modifier sheet for a product id. Returns false if unknown. */
  openProductSheet?: (productId: string) => boolean;
  closeProductSheet?: () => void;
};

let uiHooks: UiHooks = {};

/** Merge-register. Returns an unregister function for useEffect cleanup. */
export function registerUiHooks(next: UiHooks): () => void {
  uiHooks = { ...uiHooks, ...next };
  return () => {
    for (const key of Object.keys(next) as (keyof UiHooks)[]) {
      if (uiHooks[key] === next[key]) delete uiHooks[key];
    }
  };
}

export function getUiHooks(): UiHooks {
  return uiHooks;
}
