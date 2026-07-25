"use client";

import { useEffect, useState } from "react";
import { openStateAt, humanizeMinutes, type OpenState } from "@/lib/hours";

/**
 * Live open/closed badge.
 *
 * Renders nothing until mounted: the answer depends on the visitor's clock, so
 * rendering it on the server would produce a hydration mismatch for anyone in a
 * different timezone — or for everyone, once the server crosses 21:00 first.
 */
export function OpenBadge({ className = "" }: { className?: string }) {
  const [state, setState] = useState<OpenState | null>(null);

  useEffect(() => {
    const update = () => setState(openStateAt(new Date()));
    update();
    const id = setInterval(update, 60_000);
    return () => clearInterval(id);
  }, []);

  if (!state) {
    // Reserve the space so the header doesn't shift when the badge appears.
    return <span className={`inline-block h-6 w-20 ${className}`} aria-hidden />;
  }

  if (state.isOpen) {
    return (
      <span className={`badge-amber text-xs ${className}`}>
        <span
          className="inline-block size-2 rounded-full bg-ink"
          aria-hidden="true"
        />
        Abierto
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full bg-hair px-2.5 py-0.5 text-xs font-bold text-ink ${className}`}
    >
      Cerrado · abre en {humanizeMinutes(state.minutesUntilChange)}
    </span>
  );
}
