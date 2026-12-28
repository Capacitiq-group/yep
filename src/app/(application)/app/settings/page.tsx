import { redirect } from "next/navigation";

/**
 * Legacy settings URL (Stage 02 scope). Myself is the personal account
 * destination from Stage 04 onwards and contains the same profile,
 * avatar and preference systems; old links keep working via redirect.
 */
export default function SettingsRedirectPage() {
  redirect("/app/myself");
}
