"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";

/**
 * Global error boundary (Next.js 16 convention: `error: unknown`,
 * `retry()` for recovery). Offers a real recovery path and an honest
 * message — it never claims data was saved or lost.
 */
export default function ErrorPage({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  const digest =
    error instanceof Error && "digest" in error
      ? String((error as { digest?: string }).digest)
      : undefined;

  return (
    <Container className="flex min-h-dvh flex-col items-center justify-center py-16 text-center">
      <Badge variant="danger">Something went wrong</Badge>
      <h1 className="mt-6 font-display text-h1 font-extrabold text-ink">
        Something interrupted the scene.
      </h1>
      <p className="mt-4 max-w-md text-lg leading-relaxed text-ink-secondary">
        An unexpected error occurred while rendering this page. You can try
        again &mdash; the rest of your story is untouched.
      </p>
      {digest ? (
        <p className="mt-3 text-sm text-ink-secondary">
          Reference: {digest}
        </p>
      ) : null}
      <Button size="lg" className="mt-8" onClick={retry}>
        Try again
      </Button>
    </Container>
  );
}
