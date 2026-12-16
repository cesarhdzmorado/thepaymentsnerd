// web/app/layout.tsx
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { NavigationBar } from "@/components/NavigationBar";
import { Analytics } from "@vercel/analytics/react";
import { StructuredData } from "@/components/StructuredData";
import { organizationJsonLd, websiteJsonLd } from "@/lib/structuredData";
import "./globals.css";

// Fonts are self-hosted (latin subset, variable weight; OFL licences alongside)
// so production builds never depend on Google Fonts responding correctly.
// A malformed Google Fonts response failed the 2026-12-16 production build.
const inter = localFont({
  src: "./fonts/Inter-latin-var.woff2",
  weight: "100 900",
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = localFont({
  src: "./fonts/JetBrainsMono-latin-var.woff2",
  weight: "400 700",
  variable: "--font-jetbrains",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F4F7F5" },
    { color: "#0A0F0D" },
  ],
};

const verification: Metadata["verification"] = {
  google: process.env.GOOGLE_SITE_VERIFICATION || undefined,
  other: process.env.BING_SITE_VERIFICATION
    ? { "msvalidate.01": [process.env.BING_SITE_VERIFICATION] }
    : undefined,
};

export const metadata: Metadata = {
  metadataBase: new URL("https://www.thepaymentsnerd.co"),
  title: "/thepaymentsnerd - Daily Payments News",
  description: "Five critical payments insights. Zero noise. Daily.",
  verification,
  alternates: {
    canonical: "/",
    types: {
      "application/rss+xml": "/feed.xml",
    },
  },
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/favicon-96x96.png", type: "image/png", sizes: "96x96" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  openGraph: {
    title: "/thepaymentsnerd - Daily Payments News",
    description: "Five critical payments insights. Zero noise. Daily.",
    url: "https://www.thepaymentsnerd.co",
    siteName: "/thepaymentsnerd",
    type: "website",
    images: [
      {
        url: "https://www.thepaymentsnerd.co/og-image.png",
        width: 1200,
        height: 630,
        alt: "/thepaymentsnerd - Daily Payments News",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "/thepaymentsnerd - Daily Payments News",
    description: "Five critical payments insights. Zero noise. Daily.",
    images: ["https://www.thepaymentsnerd.co/og-image.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full">
      <body
        className={[
          inter.variable,
          jetbrainsMono.variable,
          "min-h-screen antialiased font-sans",
          // force the entire app to respect your CSS variables in globals.css
          "bg-[var(--bg)] text-[var(--text)]",
        ].join(" ")}
      >
        <StructuredData data={[organizationJsonLd(), websiteJsonLd()]} />
        <a
          href="#main-content"
          className="sr-only-focusable"
        >
          Skip to content
        </a>
        <div className="min-h-screen">
          <NavigationBar />

          <main id="main-content" tabIndex={-1} className="relative min-h-screen">
            {children}
          </main>
        </div>
        <Analytics />
      </body>
    </html>
  );
}
