/**
 * Shared container width.
 *
 * Every top-level strip uses this so the header, the category rail and the
 * catalogue share one alignment axis. Before this existed the header spanned
 * 100% of the viewport while the catalogue sat in a 512px column — three
 * competing left edges on a 1440px screen, which is what made the desktop
 * layout read as a stretched phone.
 *
 * Backgrounds and borders stay full-bleed; only the content is constrained.
 */
export const CONTAINER = "mx-auto w-full max-w-lg sm:max-w-3xl lg:max-w-7xl";

/** Horizontal padding that pairs with CONTAINER. */
export const CONTAINER_PAD = "px-4 lg:px-6";
