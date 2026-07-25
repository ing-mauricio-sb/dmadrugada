import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Nothing here is secret, but these pages are per-visitor and worthless
      // in an index — keeping them out avoids crawling dead order refs.
      disallow: ["/carrito", "/checkout", "/pedido/", "/api/"],
    },
    sitemap: `${SITE.url}/sitemap.xml`,
  };
}
