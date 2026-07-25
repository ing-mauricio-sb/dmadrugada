import { MENU } from "@/lib/catalog/local-catalog";
import { ContextBar } from "@/components/brand/ContextBar";
import { MenuScreen } from "@/components/menu/MenuScreen";
import { SiteFooter } from "@/components/brand/SiteFooter";

/**
 * The menu IS the home page.
 *
 * A Server Component that reads the catalog and hands it to a thin client
 * island, so the product markup arrives as HTML and only the interactive parts
 * cost JavaScript. The cart provider lives in the root layout so the cart
 * survives navigation to /carrito.
 */
export default function HomePage() {
  return (
    <>
      <ContextBar />
      <MenuScreen menu={MENU} />
      {/* Kept out of the root layout on purpose: the cart and the checkout are
          a linear flow, and a footer full of outbound links mid-checkout is an
          invitation to leave. */}
      <SiteFooter />
    </>
  );
}
