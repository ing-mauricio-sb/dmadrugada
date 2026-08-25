import type { NextConfig } from "next";

/**
 * Security headers.
 *
 * CSP is deliberately absent for now. It has to be introduced in Report-Only
 * mode against a real Culqi sandbox integration, because the exact domains
 * their checkout and 3DS flow reach are not documented — guessing them with
 * wildcards would give the illusion of a policy without the protection.
 */
const securityHeaders = [
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains",
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  {
    key: "Permissions-Policy",
    // Geolocation is self: the checkout offers an optional "use my location".
    // Microphone is self: the voice assistant uses getUserMedia in our own
    // context (SDK, not an iframe widget) — never open it to third parties.
    value: "camera=(), microphone=(self), geolocation=(self), payment=()",
  },
];

const nextConfig: NextConfig = {
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        // Order and cart pages are per-visitor and must never sit in a shared
        // cache — a CDN serving one customer's order to another is the failure
        // mode worth spending a header on.
        source: "/(carrito|checkout|pedido/.*)",
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
      },
    ];
  },
};

export default nextConfig;
