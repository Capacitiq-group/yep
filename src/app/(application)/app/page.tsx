import { redirect } from "next/navigation";

/**
 * Legacy application home. Now Playing is the post-authentication
 * landing page from Stage 04 onwards; old links to /app continue to
 * work through this redirect (no dead URLs).
 */
export default function AppIndexPage() {
  redirect("/app/now");
}
