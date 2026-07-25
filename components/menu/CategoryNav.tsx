"use client";

import { useEffect, useRef, useState } from "react";
import type { Category } from "@/lib/catalog/types";
import { CONTAINER } from "@/lib/layout";
import { BottomSheet } from "@/components/ui/BottomSheet";

type Props = {
  categories: Category[];
  counts: Record<string, number>;
  query: string;
  onQueryChange: (value: string) => void;
  resultCount: number;
  onBeforeNavigate?: () => void;
};

function SearchField({
  id,
  value,
  onChange,
  placeholder,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <div className="relative">
      <label htmlFor={id} className="sr-only">
        Buscar en la carta
      </label>

      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 grid w-11 place-items-center text-muted"
      >
        <svg
          viewBox="0 0 24 24"
          className="size-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-4-4" />
        </svg>
      </span>

      <input
        id={id}
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-describedby="menu-search-results"
        className="min-h-11 w-full rounded-full bg-sky pr-4 pl-11 text-ink placeholder:text-muted"
      />
    </div>
  );
}

function scrollToCategory(id: string) {
  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;

  document.getElementById(`cat-${id}`)?.scrollIntoView({
    behavior: reducedMotion ? "auto" : "smooth",
  });
}

/**
 * Sticky category navigation with an accessible search field and a bottom-sheet
 * category list.
 *
 * Note the DOM shape: the sticky element is the <nav>, and `overflow-x-auto`
 * lives on the inner rail. Putting the overflow on the sticky ancestor would
 * silently break `position: sticky` — it creates a new scroll container.
 *
 * The bottom sheet is rendered as a sibling of the <nav>, not a descendant, so
 * it can use <dialog> natively without interfering with the sticky behaviour.
 */
export function CategoryNav({
  categories,
  counts,
  query,
  onQueryChange,
  resultCount,
  onBeforeNavigate,
}: Props) {
  const [active, setActive] = useState(categories[0]?.id ?? "");
  const [listOpen, setListOpen] = useState(false);
  const railRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const pendingCategoryRef = useRef<string | null>(null);

  useEffect(() => {
    const sections = categories
      .map((c) => document.getElementById(`cat-${c.id}`))
      .filter((el): el is HTMLElement => el !== null);

    const observer = new IntersectionObserver(
      (entries) => {
        // The band is deliberately narrow and high on the screen: it marks a
        // section active as its heading reaches the top, not its middle.
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id.replace("cat-", ""));
      },
      { rootMargin: "-30% 0px -60% 0px", threshold: 0 },
    );

    sections.forEach((s) => observer.observe(s));
    return () => observer.disconnect();
  }, [categories]);

  // Keep the active chip in view as the user scrolls the page.
  useEffect(() => {
    const chip = railRef.current?.querySelector<HTMLElement>(
      `[data-chip="${active}"]`,
    );
    chip?.scrollIntoView({
      behavior: "smooth",
      inline: "center",
      block: "nearest",
    });
  }, [active]);

  // Dialog lifecycle, scroll lock and focus now live in <BottomSheet>. What
  // stays here is the one thing it cannot know: scrolling to the chosen
  // section only after the sheet has closed, so the scroll lock is already
  // released and the page can actually move.
  useEffect(() => {
    if (listOpen) return;

    const pendingId = pendingCategoryRef.current;
    if (!pendingId) return;
    pendingCategoryRef.current = null;

    const frame = requestAnimationFrame(() =>
      requestAnimationFrame(() => scrollToCategory(pendingId)),
    );
    return () => cancelAnimationFrame(frame);
  }, [listOpen]);

  function goTo(id: string) {
    onBeforeNavigate?.();

    if (listOpen) {
      pendingCategoryRef.current = id;
      setListOpen(false);
      return;
    }

    requestAnimationFrame(() =>
      requestAnimationFrame(() => scrollToCategory(id)),
    );
  }

  return (
    <>
      <nav
        aria-label="Categorías del menú"
        className="sticky top-0 z-30 border-b-2 border-hair bg-paper/95 backdrop-blur-md [-webkit-backdrop-filter:blur(12px)]"
      >
        {/* Two stacked rows on mobile; one row above `lg`, where the chips take
            the free space on the left and the search sits on the right. `order`
            does the swap so the DOM keeps search-then-chips for the keyboard. */}
        <div
          className={`${CONTAINER} px-4 pt-2 lg:flex lg:items-center lg:gap-4 lg:px-6 lg:py-2`}
        >
          <div className="flex items-center gap-2 lg:order-2 lg:w-72 lg:shrink-0">
            <div
              role="search"
              aria-label="Buscar platos"
              className="min-w-0 flex-1"
            >
              <div className="lg:hidden">
                <SearchField
                  id="menu-search-mobile"
                  value={query}
                  onChange={onQueryChange}
                  placeholder="Buscar alitas, chaufa..."
                />
              </div>

              <div className="hidden lg:block">
                <SearchField
                  id="menu-search-desktop"
                  value={query}
                  onChange={onQueryChange}
                  placeholder="Buscar en la carta"
                />
              </div>
            </div>

            <button
              ref={triggerRef}
              type="button"
              onClick={() => setListOpen(true)}
              aria-expanded={listOpen}
              aria-haspopup="dialog"
              aria-label="Ver todas las categorías"
              className="grid size-11 shrink-0 place-items-center rounded-2xl border-2 border-hair text-blue-ink lg:hidden"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="size-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              >
                <path d="M5 7h14M5 12h10M5 17h14" />
              </svg>
            </button>
          </div>

          {/* The rail scrolls at every width: with the search taking 18rem on
              the right, six chips can still outgrow the space on a small
              laptop. The fade marks that there is more to reach. */}
          <div className="-mx-2 mt-2 min-w-0 px-2 lg:order-1 lg:mx-0 lg:mt-0 lg:flex-1 lg:px-0">
            <div
              ref={railRef}
              className="no-scrollbar flex gap-2 overflow-x-auto [mask-image:linear-gradient(to_right,black_92%,transparent)]"
            >
              {categories.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  data-chip={c.id}
                  onClick={() => goTo(c.id)}
                  aria-current={active === c.id ? "true" : undefined}
                  className={`min-h-11 shrink-0 rounded-full px-4 text-sm font-bold whitespace-nowrap transition-colors ${
                    active === c.id
                      ? "bg-blue-deep text-paper"
                      : "border-2 border-hair text-ink"
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <p
            id="menu-search-results"
            className="sr-only"
            aria-live="polite"
            aria-atomic="true"
          >
            {query.trim()
              ? resultCount === 1
                ? "1 plato encontrado"
                : `${resultCount} platos encontrados`
              : ""}
          </p>
        </div>

      </nav>

      <BottomSheet
        open={listOpen}
        onClose={() => setListOpen(false)}
        title="Ir a una categoría"
        returnFocusTo={triggerRef}
      >
        <ul className="divide-y-2 divide-hair">
          {categories.map((category) => (
            <li key={category.id}>
              <button
                type="button"
                onClick={() => goTo(category.id)}
                aria-current={active === category.id ? "true" : undefined}
                className={`flex min-h-12 w-full items-center justify-between gap-4 rounded-xl px-3 py-2 text-left transition-colors ${
                  active === category.id ? "bg-sky" : "hover:bg-sky"
                }`}
              >
                {/* Regular weight, body font: the sheet title is the only bold
                    thing here, so it stays the anchor of the hierarchy instead
                    of competing with six equally heavy items. */}
                <span className="text-lg font-medium text-ink">
                  {category.label}
                </span>
                <span className="shrink-0 text-sm font-bold text-muted">
                  {counts[category.id] ?? 0} platos
                </span>
              </button>
            </li>
          ))}
        </ul>
      </BottomSheet>
    </>
  );
}
