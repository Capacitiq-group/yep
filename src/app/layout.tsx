import type { Metadata, Viewport } from "next";
import { Montserrat, Nunito } from "next/font/google";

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
  themeColor: "#faf7f2",
};

/**
 * Root layout carries fonts and metadata only. Page chrome lives in
 * route groups: (marketing) for public pages, (auth) for the account
 * screens, (application) for the signed-in area.
 */
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${nunito.variable} ${montserrat.variable}`}>
      <body className="flex min-h-dvh flex-col bg-canvas font-sans text-ink antialiased">
        {children}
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
