import type { NextConfig } from "next";

// 'unsafe-inline' scripts are required by Next's inline bootstrap and JSON-LD
// without nonce middleware; everything else is locked to this origin plus
// Cloudflare Turnstile and Vercel Analytics.
const contentSecurityPolicy = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com https://va.vercel-scripts.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "frame-src https://challenges.cloudflare.com",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  "upgrade-insecure-requests",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
];

const TREND_SOURCES = ["../ai/config.yml", "../ai/calendar.yml"];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The issue social card reads its font and wordmark from web/fonts at
  // runtime. Those reads are not traced automatically, so without this the
  // files are missing from the deployed function and the image returns 500.
  // The home and issue pages (trend links), the trend pages, search, the share
  // cards and studio, the daily email routes, and the sitemap also read the
  // tracked themes and the milestone calendar, which live outside web/ in the
  // Python project.
  outputFileTracingIncludes: {
    "/issues/*/opengraph-image": ["./fonts/**/*"],
    // "/" also matches every other route. The two files are small, and listing
    // the routes that need them keeps the intent readable.
    "/": TREND_SOURCES,
    "/issues/*": TREND_SOURCES,
    "/trends/opengraph-image": ["./fonts/**/*", ...TREND_SOURCES],
    "/trends/*/opengraph-image": ["./fonts/**/*", ...TREND_SOURCES],
    "/trends": TREND_SOURCES,
    "/trends/*": TREND_SOURCES,
    "/api/search": TREND_SOURCES,
    "/api/share-card": ["./fonts/**/*", ...TREND_SOURCES],
    "/api/send-daily": TREND_SOURCES,
    "/api/test-email": TREND_SOURCES,
    "/share": TREND_SOURCES,
    "/sitemap.xml": TREND_SOURCES,
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Token-bearing pages: never leak the token in a Referer header.
      {
        source: "/(confirm|unsubscribe)",
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/",
        has: [
          {
            type: "query",
            key: "date",
            value: "(?<date>\\d{4}-\\d{2}-\\d{2})",
          },
        ],
        destination: "/issues/:date",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
