import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/container";

export const metadata = {
  title: "Privacy Policy",
  description: "How Yep handles your personal information.",
};

/**
 * Stage 02 privacy page: the binding technical commitments that exist
 * in code today, stated plainly. The formal policy is published by the
 * product owner before launch.
 */
export default function PrivacyPage() {
  return (
    <Container className="py-16 sm:py-24">
      <div className="mx-auto max-w-2xl">
        <Badge variant="outline">Legal</Badge>
        <h1 className="mt-4 font-display text-h1 font-extrabold text-ink">
          Privacy Policy
        </h1>
        <p className="mt-4 text-lg leading-relaxed text-ink-secondary">
          Yep is in active development and has not launched publicly. The
          formal Privacy Policy will be published here before launch. What
          follows is what the current build actually does with your
          information &mdash; verifiable in the repository.
        </p>
        <div className="mt-8 flex flex-col gap-4">
          {[
            {
              title: "Your records are private by default",
              body: "Every user-owned table is protected by Row Level Security scoped to your identity. No other user can read your profile, preferences, progress or files — not through the app, not through the API.",
            },
            {
              title: "Evidence stays private",
              body: "Photos, screenshots, receipts and documents you attach live in a private storage bucket. Access runs through short-lived signed links tied to your account; nothing is publicly accessible.",
            },
            {
              title: "We collect the minimum",
              body: "An email address for sign-in, your name and preferences, and coarse account events (sign-in, profile updates) for security. No passwords or credentials are stored outside the authentication service.",
            },
            {
              title: "Nothing is fabricated about you",
              body: "Yep records progress only from actions you actually took. The application never invents achievements, and deleting your account deletes your data deliberately and completely.",
            },
          ].map((section) => (
            <Card key={section.title}>
              <div className="p-6">
                <h2 className="font-display text-h3 font-bold text-ink">
                  {section.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                  {section.body}
                </p>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </Container>
  );
}
