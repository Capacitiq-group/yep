import { Container } from "@/components/ui/container";

/** Route-level loading state (skeleton on the warm paper background). */
export default function Loading() {
  return (
    <div aria-busy="true" aria-live="polite" className="py-16 sm:py-24">
      <span className="sr-only">Loading&hellip;</span>
      <Container className="mx-auto max-w-3xl">
        <div className="flex flex-col items-center gap-4">
          <div className="h-6 w-52 animate-pulse rounded-full bg-surface-muted" />
          <div className="h-12 w-full max-w-xl animate-pulse rounded-xl bg-surface-muted" />
          <div className="h-12 w-3/4 max-w-lg animate-pulse rounded-xl bg-surface-muted" />
          <div className="h-11 w-56 animate-pulse rounded-xl bg-surface-muted" />
        </div>
      </Container>
    </div>
  );
}
