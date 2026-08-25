"use client";

import { useEffect, useMemo, useState } from "react";
import type { Menu, Product } from "@/lib/catalog/types";
import { useCart } from "@/lib/cart/store";
import { defaultSelections, validateSelections } from "@/lib/catalog/pricing";
import { registerUiHooks } from "@/lib/voice/bridge";
import { CategoryNav } from "./CategoryNav";
import { ProductCard } from "./ProductCard";
import { ProductSheet } from "@/components/product/ProductSheet";
import { CartBar } from "@/components/cart/CartBar";
import { CartPanel } from "@/components/cart/CartPanel";
import { CONTAINER } from "@/lib/layout";

function normalizeSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es-PE");
}

/**
 * The interactive shell of the menu.
 *
 * Kept as a thin client island: the page itself stays a Server Component and
 * passes the already-read catalog in, so the menu markup ships as HTML.
 */
export function MenuScreen({ menu }: { menu: Menu }) {
  const [openProduct, setOpenProduct] = useState<Product | null>(null);
  const [query, setQuery] = useState("");
  const { add, lines } = useCart();

  const categoryById = useMemo(
    () => new Map(menu.categories.map((category) => [category.id, category])),
    [menu.categories],
  );

  const categoryCounts = useMemo(() => {
    const result: Record<string, number> = {};
    for (const product of menu.products) {
      result[product.categoryId] = (result[product.categoryId] ?? 0) + 1;
    }
    return result;
  }, [menu.products]);

  const cartCounts = useMemo(() => {
    const result: Record<string, number> = {};
    for (const line of lines) {
      result[line.productId] = (result[line.productId] ?? 0) + line.qty;
    }
    return result;
  }, [lines]);

  const normalizedQuery = useMemo(
    () => normalizeSearch(query.trim()),
    [query],
  );

  const filteredProducts = useMemo(() => {
    if (!normalizedQuery) return menu.products;

    return menu.products.filter((product) => {
      const category = categoryById.get(product.categoryId);
      const haystack = normalizeSearch(
        [
          product.name,
          product.desc,
          category?.label ?? "",
          category?.blurb ?? "",
        ].join(" "),
      );
      return haystack.includes(normalizedQuery);
    });
  }, [categoryById, menu.products, normalizedQuery]);

  // Voice bridge: what only this mounted screen can do — write the search
  // query through React state and open/close the product sheet. Dependency-
  // less on purpose: re-registers fresh closures every render and cleans up
  // on unmount, so the voice layer never holds a stale setQuery. The lint
  // warning is a false positive — setQuery is stored as a hook, never called
  // during the effect, so no update chain can start here.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    return registerUiHooks({
      setMenuQuery: setQuery,
      getMenuQuery: () => query,
      openProductSheet: (productId) => {
        const product = menu.products.find((p) => p.id === productId);
        if (!product) return false;
        setOpenProduct(product);
        return true;
      },
      closeProductSheet: () => setOpenProduct(null),
    });
  });

  function quickAdd(product: Product) {
    const selections = defaultSelections(product);
    // A product can only skip the sheet if its defaults already satisfy it.
    if (validateSelections(product, selections).length > 0) {
      setOpenProduct(product);
      return;
    }
    add({ product, selections, qty: 1 });
  }

  return (
    <>
      <CategoryNav
        categories={menu.categories}
        counts={categoryCounts}
        query={query}
        onQueryChange={setQuery}
        resultCount={filteredProducts.length}
        onBeforeNavigate={() => setQuery("")}
      />

      {/* One grid holds catalogue + summary panel above `lg`, so both share the
          container's alignment instead of floating independently. */}
      {/* No `items-start`: it would size the aside to its content, leaving the
          sticky panel no room to travel inside its own container. Stretched to
          the row height, the panel can follow the scroll. */}
      <div
        className={`${CONTAINER} lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-8 lg:px-6`}
      >
        <main className="pb-28 lg:pb-12">
          <h1 className="sr-only">Carta D&apos;Madrugada</h1>
          {filteredProducts.length === 0 ? (
            <div className="mx-4 mt-8 rounded-2xl border-2 border-hair bg-paper px-5 py-8 text-center lg:mx-0">
              <h2 className="font-display text-xl font-extrabold text-ink">
                No encontramos platos
              </h2>
              <p className="mt-2 text-sm text-muted">
                No hay resultados para “{query.trim()}”. Prueba con alitas,
                chaufa, broaster o bebidas.
              </p>
            </div>
          ) : (
            menu.categories.map((category) => {
              const products = filteredProducts.filter(
                (product) => product.categoryId === category.id,
              );
              if (products.length === 0) return null;

              return (
                <section
                  key={category.id}
                  id={`cat-${category.id}`}
                  aria-labelledby={`heading-${category.id}`}
                  className="scroll-mt-36 pt-7"
                >
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 px-4 lg:px-0">
                    <h2
                      id={`heading-${category.id}`}
                      className="font-display text-xl font-extrabold tracking-tight text-blue-ink uppercase sm:text-2xl"
                    >
                      {category.label}
                    </h2>

                    {category.blurb && (
                      <p className="text-sm font-medium text-muted sm:text-base">
                        {category.blurb}
                      </p>
                    )}
                  </div>

                  <div className="mt-3 grid gap-3 px-4 sm:grid-cols-2 sm:gap-4 lg:px-0">
                    {products.map((product) => (
                      <ProductCard
                        key={product.id}
                        product={product}
                        onOpen={setOpenProduct}
                        onQuickAdd={quickAdd}
                        inCart={cartCounts[product.id] ?? 0}
                      />
                    ))}
                  </div>
                </section>
              );
            })
          )}
        </main>

        <CartPanel />
      </div>

      <ProductSheet
        product={openProduct}
        onClose={() => setOpenProduct(null)}
      />
      <CartBar />
      {/* Cart feedback is announced by the toast region (role="status"); a
          second live region here would make every action read out twice. */}
    </>
  );
}
