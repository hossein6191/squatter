import type { Metadata, Viewport } from "next";
import { Chivo_Mono, Figtree, Saira_Stencil } from "next/font/google";

import "./globals.css";
import { Frame } from "@/components/frame";
import { Providers } from "@/components/providers";
import { SITE_LINE, SITE_NAME, SITE_TAGLINE } from "@/lib/config";

// Figtree to read, Chivo Mono for every registry field, Saira Stencil for the registry stamps.
const figtree = Figtree({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: "--font-figtree", display: "swap" });
const chivo = Chivo_Mono({ subsets: ["latin"], weight: ["400", "500", "700"], variable: "--font-chivo", display: "swap" });
const saira = Saira_Stencil({ subsets: ["latin"], weight: "700", variable: "--font-saira", display: "swap", adjustFontFallback: false });

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: `${SITE_NAME}: domain disputes read by the network`, template: `%s · ${SITE_NAME}` },
  description: SITE_LINE,
  applicationName: SITE_NAME,
  openGraph: { title: SITE_NAME, description: SITE_TAGLINE },
};

export const viewport: Viewport = { themeColor: "#AAB3BF", colorScheme: "light", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${figtree.variable} ${chivo.variable} ${saira.variable} antialiased`}>
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-card-2 focus:px-3 focus:py-2">
          Skip to the page
        </a>
        <Providers>
          <Frame>{children}</Frame>
        </Providers>
      </body>
    </html>
  );
}
