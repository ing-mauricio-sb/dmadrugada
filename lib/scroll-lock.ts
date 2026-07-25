/**
 * Body scroll lock for modal sheets.
 *
 * `overflow: hidden` on its own is not reliable on iOS Safari — the page
 * behind the sheet keeps rubber-banding. Pinning the body with
 * `position: fixed` at a negative offset is what actually holds, at the cost
 * of having to restore the scroll position by hand on release.
 *
 * Reference-counted because a sheet can open while another is closing.
 */

let lockCount = 0;
let savedScrollY = 0;

export function lockBodyScroll(): void {
  if (typeof document === "undefined") return;
  lockCount += 1;
  if (lockCount > 1) return;

  savedScrollY = window.scrollY;
  document.documentElement.dataset.scrollLocked = "true";
  Object.assign(document.body.style, {
    position: "fixed",
    top: `-${savedScrollY}px`,
    left: "0",
    right: "0",
    width: "100%",
  });
}

export function unlockBodyScroll(): void {
  if (typeof document === "undefined") return;
  lockCount = Math.max(0, lockCount - 1);
  if (lockCount > 0) return;

  delete document.documentElement.dataset.scrollLocked;
  Object.assign(document.body.style, {
    position: "",
    top: "",
    left: "",
    right: "",
    width: "",
  });
  // Instant, not smooth: the user should land exactly where they left.
  window.scrollTo({ top: savedScrollY, behavior: "instant" });
}
