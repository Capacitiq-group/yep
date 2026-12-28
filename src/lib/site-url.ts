import "server-only";

import { headers } from "next/headers";

import { siteConfig } from "@/config/site";

/**
 * Resolve the canonical site URL for the current request.
 *
 * Email redirect URLs (verification, recovery) must be absolute. We
 * prefer the configured NEXT_PUBLIC_SITE_URL, and fall back to the
 * incoming request's origin so preview deployments and local
 * development both produce working links.
 */
export async function getSiteUrl(): Promise<string> {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) {
    return configured.replace(/\/$/, "");
  }

  try {
    const headerList = await headers();
    const host = headerList.get("x-forwarded-host") ?? headerList.get("host");
    if (host) {
      const proto =
        headerList.get("x-forwarded-proto") ??
        (host.startsWith("localhost") || host.startsWith("127.0.0.1")
          ? "http"
          : "https");
      return `${proto}://${host}`;
    }
  } catch {
    // headers() unavailable outside request scope (e.g. static render).
  }

  return siteConfig.url.replace(/\/$/, "");
}
