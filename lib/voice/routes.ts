/**
 * Route vocabulary for the voice layer.
 *
 * The assistant never sees pathnames or URLs — only these route names. The
 * mapping lives in one place so the target registry, the handlers and the
 * session context all agree on what screen the visitor is on.
 */
export type Route = "menu" | "carrito" | "checkout" | "confirmacion" | "cuenta";

export function routeFromPathname(pathname: string): Route | null {
  if (pathname === "/") return "menu";
  if (pathname === "/carrito") return "carrito";
  if (pathname === "/checkout") return "checkout";
  if (pathname.startsWith("/pedido/")) return "confirmacion";
  if (pathname === "/cuenta") return "cuenta";
  return null;
}

/**
 * Where navigation CAN go. `confirmacion` returns null on purpose: it needs an
 * order ref in the path, so the assistant can highlight things there but can
 * never navigate INTO it — the order flow does that.
 */
export function pathForRoute(route: Route): string | null {
  switch (route) {
    case "menu":
      return "/";
    case "carrito":
      return "/carrito";
    case "checkout":
      return "/checkout";
    case "cuenta":
      return "/cuenta";
    case "confirmacion":
      return null;
  }
}
