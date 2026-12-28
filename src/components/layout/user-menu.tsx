import Link from "next/link";

import { buttonStyles } from "@/components/ui/button";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import { getSessionUser } from "@/server/auth/session";

/**
 * Session-aware header menu. Async server component rendered inside a
 * Suspense boundary so public pages keep their static shell while the
 * session check streams in.
 */
export async function UserMenu() {
  const user = await getSessionUser();

  if (!user) {
    return (
      <div className="flex items-center gap-3">
        <Link
          href="/login"
          className="text-sm font-bold text-ink-secondary hover:text-ink"
        >
          Sign in
        </Link>
        <Link href="/register" className={buttonStyles("primary", "md")}>
          Create account
        </Link>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3">
      <Link
        href="/app/now"
        className="text-sm font-bold text-ink-secondary hover:text-ink"
      >
        Open Yep
      </Link>
      <SignOutButton variant="secondary" size="sm" />
    </div>
  );
}
