import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { siteConfig } from "@/config/site";

/**
 * Foundations-release landing page. States the product identity and the
 * Season Story concept, and demonstrates the design-token system.
 * Deliberately NOT a product screen: onboarding, templates and the app
 * shell arrive in their own stages.
 */

interface StoryCard {
  meta: string;
  title: string;
  body: string;
  span?: string;
  tone?: "principle";
}

const seasonStoryCards: StoryCard[] = [
  {
    meta: "One day",
    title: "Scene",
    body: "The smallest honest unit of progress: one focused part of your journey you can actually do today.",
  },
  {
    meta: "One week",
    title: "Episode",
    body: "Scenes connect into a weekly episode you can review, adjust and celebrate.",
  },
  {
    meta: "About 90 days",
    title: "Season",
    body: "A complete arc around one ambition, with milestones, activities and meaningful experiences — designed for a season of your life, not a wall of checkboxes.",
    span: "lg:col-span-2",
  },
  {
    meta: "What actually happened",
    title: "Timeline of Proof",
    body: "Every completed scene is recorded as it happened. Yep never invents achievements and never claims work you did not do — your story stays genuinely yours.",
    span: "lg:col-span-2",
  },
  {
    meta: "Reflect & choose",
    title: "Season finale",
    body: "Close each season with an honest reflection on the journey and a deliberate choice about what comes next.",
  },
  {
    meta: "Founding principle",
    title: "Built to adapt to you",
    body: siteConfig.principle,
    tone: "principle",
  },
];

const notItems = [
  "A habit tracker",
  "A to-do list",
  "A project-management dashboard",
  "A generic AI chatbot",
  "A motivational-quote app",
];

const releaseItems = [
  {
    title: "Design system",
    body: "Design tokens, Nunito and Montserrat typography, rounded bento cards and the full interaction-state standard.",
  },
  {
    title: "App architecture",
    body: "Next.js App Router in strict TypeScript, clean folder structure, layouts and routing foundations.",
  },
  {
    title: "Integration boundaries",
    body: "Supabase, DeepSeek, Resend and Paystack prepared as server-side, credential-safe modules.",
  },
  {
    title: "Quality gates",
    body: "ESLint, type checking, Vitest and the production build wired into the workflow from day one.",
  },
];

export default function HomePage() {
  return (
    <>
      {/* Hero */}
        <section className="py-16 sm:py-24">
          <Container className="mx-auto max-w-3xl text-center">
            <Badge variant="accent">Stage 01 &middot; Foundations release</Badge>
            <h1 className="mt-6 font-display text-display font-extrabold text-balance text-ink">
              ChatGPT answers when you ask.{" "}
              <span className="text-accent-strong">
                Yep shows up and keeps your story going.
              </span>
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-ink-secondary">
              Yep is an intelligent personal progress platform. It turns
              ambitions into living journeys, offers practical daily guidance,
              adapts your plan when circumstances change, and documents the
              progress you actually made.
            </p>
            <p className="mt-4 font-display text-lg font-bold text-ink">
              {siteConfig.promise}
            </p>
            <div className="mt-10 flex flex-col items-center gap-3">
              <Button size="lg" disabled aria-describedby="cta-note">
                Start your first season
              </Button>
              <p id="cta-note" className="max-w-md text-sm text-ink-secondary">
                Product screens arrive in upcoming stages &mdash; this release
                establishes the foundations they will stand on.
              </p>
            </div>
          </Container>
        </section>

        {/* Season Story */}
        <section className="border-y border-border bg-surface-muted py-16 sm:py-24">
          <Container>
            <div className="max-w-2xl">
              <Badge variant="outline">The signature experience</Badge>
              <h2 className="mt-4 font-display text-h2 font-extrabold text-ink">
                Your life, told as a Season Story
              </h2>
              <p className="mt-3 text-lg leading-relaxed text-ink-secondary">
                A day is a scene. A week is an episode. About ninety days is a
                season. Yep keeps the whole story &mdash; and records only what
                really happened.
              </p>
            </div>

            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {seasonStoryCards.map((card) => (
                <Card
                  key={card.title}
                  interactive
                  className={
                    card.tone === "principle"
                      ? "bg-accent-soft"
                      : card.span
                  }
                >
                  <div className="flex h-full flex-col p-6">
                    <Badge
                      variant={card.tone === "principle" ? "accent" : "neutral"}
                      className="self-start"
                    >
                      {card.meta}
                    </Badge>
                    <h3 className="mt-4 font-display text-h3 font-bold text-ink">
                      {card.title}
                    </h3>
                    <p
                      className={
                        card.tone === "principle"
                          ? "mt-2 text-sm font-semibold leading-relaxed text-ink"
                          : "mt-2 text-sm leading-relaxed text-ink-secondary"
                      }
                    >
                      {card.body}
                    </p>
                  </div>
                </Card>
              ))}
            </div>
          </Container>
        </section>

        {/* What Yep is not */}
        <section className="py-16 sm:py-24">
          <Container className="mx-auto max-w-3xl text-center">
            <h2 className="font-display text-h2 font-extrabold text-ink">
              What Yep is not
            </h2>
            <p className="mt-3 text-lg leading-relaxed text-ink-secondary">
              No streak scores, no shame mechanics, no dashboards for their own
              sake. Yep adapts to people &mdash; never the other way around.
            </p>
            <ul
              role="list"
              className="mt-8 flex flex-wrap items-center justify-center gap-3"
            >
              {notItems.map((item) => (
                <li
                  key={item}
                  className="rounded-full border border-border bg-surface px-4 py-2 text-sm font-semibold text-ink-secondary"
                >
                  {item}
                </li>
              ))}
            </ul>
          </Container>
        </section>

        {/* Foundations release contents */}
        <section className="border-t border-border bg-surface-muted py-16 sm:py-24">
          <Container>
            <div className="max-w-2xl">
              <Badge variant="outline">This release</Badge>
              <h2 className="mt-4 font-display text-h2 font-extrabold text-ink">
                Inside the foundations release
              </h2>
              <p className="mt-3 text-lg leading-relaxed text-ink-secondary">
                Everything below is real and verified &mdash; not scaffolding
                pretending to work.
              </p>
            </div>
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {releaseItems.map((item) => (
                <Card key={item.title}>
                  <div className="p-6">
                    <h3 className="font-display text-base font-bold text-ink">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                      {item.body}
                    </p>
                  </div>
                </Card>
              ))}
            </div>
          </Container>
        </section>
    </>
  );
}
