import type { Metadata, Viewport } from "next";
import { Fredoka, Nunito } from "next/font/google";
import { SITE } from "@/lib/site";
import { restaurantJsonLd } from "@/lib/seo";
import { CartProvider } from "@/lib/cart/store";
import { AuthProvider } from "@/lib/auth/store";
import { ToastProvider } from "@/components/ui/Toast";
import { VoiceProvider } from "@/components/voice/VoiceProvider";
import "./globals.css";

const fredoka = Fredoka({
  subsets: ["latin"],
  variable: "--font-fredoka",
  display: "swap",
});

const nunito = Nunito({
  subsets: ["latin"],
  variable: "--font-nunito",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: {
    default: `${SITE.name} — Delivery de comida en la madrugada | Chiclayo (9PM–4:30AM)`,
    template: `%s · ${SITE.name}`,
  },
  description:
    "Antojos nocturnos con delivery en Chiclayo de 9:00 PM a 4:30 AM. Alitas, chaufa, broaster, hamburguesas y más — pide en dos toques.",
  keywords: [
    "delivery Chiclayo",
    "comida madrugada Chiclayo",
    "delivery nocturno Chiclayo",
    "alitas Chiclayo",
    "chaufa delivery",
    "D'Madrugada",
  ],
  openGraph: {
    type: "website",
    locale: "es_PE",
    siteName: SITE.name,
    title: `${SITE.name} — Comida en la madrugada · Chiclayo`,
    description:
      "Delivery nocturno en Chiclayo de 9:00 PM a 4:30 AM. Tu antojo no duerme.",
  },
  twitter: { card: "summary_large_image" },
};

/**
 * `viewportFit: "cover"` is what makes env(safe-area-inset-*) report the real
 * device insets — without it, sticky CTAs sit under the iPhone home indicator.
 * No `maximumScale`: blocking pinch-zoom would violate WCAG.
 */
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff",
  colorScheme: "light",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es-PE" className={`${fredoka.variable} ${nunito.variable}`}>
      <body className="flex min-h-dvh flex-col">
        {/* Client boundary kept at the root so the cart survives navigation
            between the menu, the cart page and checkout. */}
        {/* Toasts wrap the cart: the store reports what happened through them,
            so the provider has to exist above it. */}
        {/* Auth sits between the two: it announces through toasts, while the
            cart never needs to know who is signed in. */}
        {/* Voice sits inside the cart: its tools operate the same store the
            buttons do, and it announces through the same toasts. */}
        <ToastProvider>
          <AuthProvider>
            <CartProvider>
              <VoiceProvider>{children}</VoiceProvider>
            </CartProvider>
          </AuthProvider>
        </ToastProvider>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(restaurantJsonLd()).replace(/</g, "\\u003c"),
          }}
        />
      </body>
    </html>
  );
}
