import { Card } from "@/components/ui/card";
import { ResetPasswordForm } from "@/features/auth/components/reset-password-form";

export const metadata = {
  title: "Set a new password",
  description: "Choose a new password for your Yep account.",
};

/**
 * Reached through the recovery flow with a fresh session. If the link
 * was expired or already used, the proxy redirects to /forgot-password
 * (which explains what happened) — this page only renders with a valid
 * recovery session.
 */
export default function ResetPasswordPage() {
  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="font-display text-h2 font-extrabold text-ink">
          Set a new password
        </h1>
        <p className="mt-2 text-ink-secondary">
          Your reset link is verified. Choose a new password for your account.
        </p>
      </div>

      <Card className="p-6 sm:p-8">
        <ResetPasswordForm />
      </Card>
    </div>
  );
}
