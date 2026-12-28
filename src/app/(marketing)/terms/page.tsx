import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/container";

export const metadata = {
  title: "Terms of Service",
  description: "The terms that will govern the Yep service.",
};

/**
 * Stage 02: the service is not publicly launched, so full legal terms
 * do not exist yet. This page states honestly what governs today and
 * what the registration checkbox refers to. The final documents are
 * supplied by the product owner before launch.
 */
export default function TermsPage() {
  return (
    <Container className="py-16 sm:py-24">
      <div className="mx-auto max-w-2xl">
        <Badge variant="outline">Legal</Badge>
        <h1 className="mt-4 font-display text-h1 font-extrabold text-ink">
          Terms of Service
        </h1>
        <p className="mt-4 text-lg leading-relaxed text-ink-secondary">
          Yep is in active development and has not launched publicly. The
          complete Terms of Service will be published here by the product owner
          before the service opens to real users.
        </p>
        <Card className="mt-8">
          <div className="flex flex-col gap-4 p-6">
            <h2 className="font-display text-h3 font-bold text-ink">
              What governs your account today
            </h2>
            <p className="text-sm leading-relaxed text-ink-secondary">
              By creating an account you accept the commitments Yep already
              makes in code and product rules: your data stays private by
              default, the application never fabricates achievements or
              progress on your behalf, and inactivity never erases your
              recorded history.
            </p>
            <p className="text-sm leading-relaxed text-ink-secondary">
              During development, accounts and their data may be reset between
              releases. Nothing in this pre-launch phase constitutes a service
              guarantee.
            </p>
          </div>
        </Card>
      </div>
    </Container>
  );
}
