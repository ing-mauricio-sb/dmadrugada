"use client";

import { useEffect, useState } from "react";

/**
 * True at the `lg` breakpoint and up (1024px — keep in sync with Tailwind).
 *
 * Starts false on purpose: client components are prerendered on the server,
 * where no viewport exists, so guessing would risk a hydration mismatch.
 * Callers use it for navigation decisions (redirects, link targets), which
 * settle in an effect or at tap time — never for first-paint layout.
 */
export function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  return isDesktop;
}
