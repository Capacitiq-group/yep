import type { Metadata, Viewport } from "next";
import { Montserrat, Nunito } from "next/font/google";

import { AppProviders } from "@/components/theme/providers";
import { themeBootstrapScript } from "@/lib/theme";

import "./globals.css";

/* Nunito: body copy — rounded, warm, highly readable.
   Montserrat: display/headings — geometric, confident. */
const nunito = Nunito({
  subsets: ["latin"],
  variable: "--font-nunito",
  display: "swap",
});

const montserrat = Montserrat({
  subsets: ["latin"],
  variable: "--font-montserrat",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrlForMetadata()),
  title: {
    default: "Yep — shows up and keeps your story going",
    template: "%s · Yep",
  },
  description: siteDescription(),
  applicationName: "Yep",
  openGraph: {
    title: "Yep — shows up and keeps your story going",
    description: siteDescription(),
    siteName: "Yep",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#faf7f2" },
    { media: "(prefers-color-scheme: dark)", color: "#17120e" },
  ],
};

/**
 * Root layout carries fonts, metadata and the client providers. The
 * inline theme bootstrap runs before first paint (no flash of the
 * wrong theme); page chrome lives in route groups: (marketing) for
 * public pages, (auth) for the account screens, (application) for the
 * signed-in area.
 */
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // suppressHydrationWarning: the bootstrap script sets data-theme
    // before hydration, so React must not "fix" the server attributes.
    <html
      lang="en"
      // Next 16 route-transition guidance: the global smooth-scroll
      // rule is intentional, so opt route changes out of it.
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${nunito.variable} ${montserrat.variable}`}
    >
      <body className="flex min-h-dvh flex-col bg-canvas font-sans text-ink antialiased">
        <script dangerouslySetInnerHTML={{ __html: themeBootstrapScript }} />
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}

function siteDescription(): string {
  return (
    "Yep is an intelligent personal progress platform. Turn ambitions into living journeys, receive practical daily guidance, adapt plans when circumstances change, and document genuine progress."
  );
}

function siteUrlForMetadata(): string {
  return process.env.NEXT_PUBLIC_SITE_URL?.trim() || "http://localhost:3000";
}
