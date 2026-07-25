import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";
import { PRIVACY_PATH } from "@/lib/legal";

/**
 * Only the menu and the privacy notice are indexable — cart, checkout and
 * orders are per-visitor.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: SITE.url,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${SITE.url}${PRIVACY_PATH}`,
      lastModified: new Date(),
      changeFrequency: "yearly",
      priority: 0.3,
    },
  ];
}
