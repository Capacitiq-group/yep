import Link from "next/link";

import { buttonStyles } from "@/components/ui/button";
import { Container } from "@/components/ui/container";

export default function NotFound() {
  return (
    <Container className="flex min-h-dvh flex-col items-center justify-center py-16 text-center">
      <p className="font-display text-7xl font-extrabold text-accent-strong">
        404
      </p>
      <h1 className="mt-6 font-display text-h1 font-extrabold text-ink">
        This scene does not exist.
      </h1>
      <p className="mt-4 max-w-md text-lg leading-relaxed text-ink-secondary">
        The page you are looking for is not part of the story &mdash; at least
        not yet.
      </p>
      <Link href="/" className={buttonStyles("primary", "lg", "mt-8")}>
        Back to the beginning
      </Link>
    </Container>
  );
}
