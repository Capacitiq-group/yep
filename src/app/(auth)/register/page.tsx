import { Card } from "@/components/ui/card";
import { RegisterForm } from "@/features/auth/components/register-form";

export const metadata = {
  title: "Create your account",
  description: "Create your Yep account and start your first season.",
};

export default function RegisterPage() {
  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="font-display text-h2 font-extrabold text-ink">
          Create your account
        </h1>
        <p className="mt-2 text-ink-secondary">
          One account for every journey. Your records stay private, and Yep
          never invents your progress.
        </p>
      </div>

      <Card className="p-6 sm:p-8">
        <RegisterForm />
      </Card>
    </div>
  );
}
