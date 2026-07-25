import { SITE, WA_NUMBER, IG_URL, TIKTOK_URL, FB_URL } from "@/lib/site";

/**
 * schema.org Restaurant JSON-LD, injected once in the root layout.
 *
 * v1 shipped this without `address` or `geo`, which are the two fields local
 * search actually uses. `areaServed` alone does not place the business on a map.
 * The street address is still missing from the business data — see [confirmar].
 */
export function restaurantJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Restaurant",
    name: SITE.name,
    url: SITE.url,
    description:
      "Delivery de comida en la madrugada en Chiclayo. Alitas, chaufa, broaster, hamburguesas y más, de 9:00 PM a 4:30 AM.",
    servesCuisine: ["Peruana", "Comida rápida", "Antojos nocturnos"],
    telephone: `+${WA_NUMBER}`,
    priceRange: "S/",
    address: {
      "@type": "PostalAddress",
      // [confirmar] streetAddress — the business has not provided one yet.
      addressLocality: SITE.city,
      addressRegion: SITE.region,
      addressCountry: "PE",
    },
    areaServed: {
      "@type": "City",
      name: SITE.city,
      containedInPlace: {
        "@type": "AdministrativeArea",
        name: `${SITE.region}, ${SITE.country}`,
      },
    },
    openingHoursSpecification: [
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: [
          "Monday",
          "Tuesday",
          "Wednesday",
          "Thursday",
          "Friday",
          "Saturday",
          "Sunday",
        ],
        opens: SITE.opens,
        closes: SITE.closes,
      },
    ],
    hasMenu: SITE.url,
    sameAs: [IG_URL, TIKTOK_URL, FB_URL],
  };
}
