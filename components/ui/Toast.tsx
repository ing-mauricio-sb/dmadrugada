"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

export type ToastTone = "success" | "info" | "danger";

type Toast = {
  id: number;
  message: string;
  tone: ToastTone;
  /** Flipped once the dwell time is over, so the exit animation can play
      before the toast is unmounted EXIT_MS later. */
  leaving: boolean;
};

type ToastContextValue = {
  showToast: (message: string, tone?: ToastTone) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

/** Long enough to read a short sentence, short enough not to nag.
    Keep in sync with `.animate-toast-progress` in globals.css. */
const DISMISS_MS = 2000;
/** Keep in sync with `.animate-toast-out` in globals.css. */
const EXIT_MS = 280;

const ICONS: Record<ToastTone, ReactNode> = {
  success: (
    <svg viewBox="0 0 16 16" fill="none" className="size-3.5">
      <path
        d="M3 8.5l3.2 3L13 5"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
  info: (
    <svg viewBox="0 0 16 16" fill="none" className="size-3.5">
      <path
        d="M8 7.2v4.3"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <circle cx="8" cy="3.8" r="1.4" fill="currentColor" />
    </svg>
  ),
  danger: (
    <svg viewBox="0 0 16 16" fill="none" className="size-3.5">
      <path
        d="M2.8 4.3h10.4M6.3 4V3a1 1 0 0 1 1-1h1.4a1 1 0 0 1 1 1v1M4.4 4.3l.5 8.1a1.5 1.5 0 0 0 1.5 1.4h3.2a1.5 1.5 0 0 0 1.5-1.4l.5-8.1"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
};

/** Minimal: the tone shows only in the icon and the lifetime bar. */
const TONE_STYLES: Record<ToastTone, { icon: string; bar: string }> = {
  success: { icon: "text-emerald-600", bar: "bg-emerald-600/50" },
  info: { icon: "text-blue-ink", bar: "bg-blue-ink/50" },
  danger: { icon: "text-danger", bar: "bg-danger/50" },
};

/**
 * Transient feedback for cart actions.
 *
 * This doubles as the screen-reader announcement: the toast carries
 * `role="status"`, so adding a separate visually-hidden live region would make
 * assistive tech read every action twice.
 *
 * Toasts overlap as a deck instead of stacking vertically: the newest one
 * lands in front and the previous ones recede up and back, so rapid "+"/"−"
 * taps never grow a column that eats the screen. Each toast drops in, holds
 * for DISMISS_MS (the bottom bar drains to show the remaining time), then
 * floats out instead of vanishing mid-read.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(0);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const showToast = useCallback((message: string, tone: ToastTone = "success") => {
    const id = nextId.current++;
    setToasts((prev) => [...prev, { id, message, tone, leaving: false }]);

    // Two-stage dismissal: first flag the toast so the fade-out plays, only
    // then unmount it. Removing it outright would cut the animation off.
    const leaveTimer = setTimeout(() => {
      setToasts((prev) =>
        prev.map((t) => (t.id === id ? { ...t, leaving: true } : t)),
      );
      const removeTimer = setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
        timers.current.delete(id);
      }, EXIT_MS);
      timers.current.set(id, removeTimer);
    }, DISMISS_MS);

    timers.current.set(id, leaveTimer);
  }, []);

  // Clear pending timers if the tree unmounts mid-flight.
  useEffect(() => {
    const pending = timers.current;
    return () => {
      pending.forEach(clearTimeout);
      pending.clear();
    };
  }, []);

  const value = useMemo(() => ({ showToast }), [showToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}

      {/* Top of the screen on purpose: the bottom edge already belongs to the
          cart bar on mobile, and a toast there would cover the very control the
          user just used. `pointer-events-none` keeps it from blocking taps.

          The grid cell trick (`col-start-1 row-start-1` on every child) makes
          all toasts share one cell, so they overlap exactly and the deck never
          gets taller than the largest toast. Only the two newest are visible;
          deeper ones stay mounted purely so their exit animation can finish. */}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed inset-x-0 top-0 z-50 px-3 pt-[calc(0.75rem+env(safe-area-inset-top))]"
      >
        <div className="mx-auto grid w-fit max-w-sm justify-items-center">
          {toasts.map((toast, index) => {
            // 0 = newest, in front. Older toasts recede with each new arrival.
            const depth = toasts.length - 1 - index;
            const styles = TONE_STYLES[toast.tone];
            return (
              <div
                key={toast.id}
                style={{ zIndex: index }}
                className={`relative col-start-1 row-start-1 flex max-w-sm items-center gap-2.5 overflow-hidden rounded-xl border border-hair bg-paper/80 px-4 pb-3.5 pt-3 text-sm font-semibold text-ink shadow-[0_8px_30px_rgba(7,33,66,0.12)] backdrop-blur-md transition-[transform,opacity] duration-200 ${
                  toast.leaving
                    ? depth === 0
                      ? "animate-toast-out"
                      : "-translate-y-3 scale-90 opacity-0"
                    : depth === 0
                      ? "animate-toast-in"
                      : depth === 1
                        ? "-translate-y-2 scale-95 opacity-60"
                        : "-translate-y-3 scale-90 opacity-0"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`grid size-5 shrink-0 place-items-center ${styles.icon}`}
                >
                  {ICONS[toast.tone]}
                </span>
                {toast.message}
                {/* Lifetime bar: drains over DISMISS_MS so the fade-out never
                    feels abrupt. */}
                <span
                  aria-hidden="true"
                  className={`animate-toast-progress absolute inset-x-0 bottom-0 h-0.5 origin-left ${styles.bar}`}
                />
              </div>
            );
          })}
        </div>
      </div>
    </ToastContext.Provider>
  );
}

/**
 * Safe to call outside a ToastProvider: returns a no-op.
 *
 * The cart store lives in the root layout and is also exercised by tests and
 * isolated renders; making feedback a hard dependency would turn a missing
 * provider into a crash instead of silence.
 */
export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  return ctx ?? { showToast: () => {} };
}
