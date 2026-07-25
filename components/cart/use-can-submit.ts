"use client";

import { useEffect, useState } from "react";
import { openStateAt, orderingPolicy } from "@/lib/hours";

/**
 * Whether an order can be submitted right now.
 *
 * Starts optimistic (`true`) and corrects after mount: the answer depends on
 * the visitor's clock, and client components are prerendered on the server, so
 * computing it during render would guarantee a hydration mismatch.
 *
 * Shared by CartBar (mobile) and CartPanel (desktop) — they are never visible
 * at the same time, but both need the same answer.
 */
export function useCanSubmit(): boolean {
  const [canSubmit, setCanSubmit] = useState(true);

  useEffect(() => {
    const update = () =>
      setCanSubmit(orderingPolicy(openStateAt(new Date())).canSubmit);
    update();
    const id = setInterval(update, 60_000);
    return () => clearInterval(id);
  }, []);

  return canSubmit;
}
