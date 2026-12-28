import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { siteConfig } from "@/config/site";

/**
 * Landing page. States the product identity and the Season Story
 * concept, demonstrates the design-token system, and routes new users
 * into the real registration/sign-in flows (Stage 02).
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
    title: "Design tokens & themes",
    body: "A central token system for colour, type, spacing, shape, elevation and motion — with a carefully tuned dark theme and a light/dark/system switch.",
  },
  {
    title: "Component library",
    body: "Buttons, cards, form controls, badges, progress, dialogs, toasts and more — accessible primitives every future feature will reuse.",
  },
  {
    title: "Accounts & security",
    body: "Registration with verified email, sign-in, password recovery, protected routes and Row Level Security on every user table.",
  },
  {
    title: "Your profile",
    body: "Display name, time zone, country and language, preferences and a private avatar — the identity layer the whole product stands on.",
  },
];

export default function HomePage() {
  return (
    <>
      {/* Hero */}
        <section className="py-16 sm:py-24">
          <Container className="mx-auto max-w-3xl text-center">
            <Badge variant="accent">Stage 03 &middot; Design system</Badge>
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
              <div className="flex flex-col items-center gap-3 sm:flex-row">
                <Link href="/register" className={buttonStyles("primary", "lg")}>
                  Create your account
                </Link>
                <Link
                  href="/login"
                  className="text-sm font-bold text-accent-strong hover:underline"
                >
                  Already have an account? Sign in
                </Link>
              </div>
              <p className="max-w-md text-sm text-ink-secondary">
                Explore the full visual language on the{" "}
                <Link href="/design-system" className="font-bold text-accent-strong hover:underline">
                  design system reference
                </Link>
                . Product screens arrive in upcoming stages.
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
                really happened. The design system below already speaks this
                language.
              </p>
            </div>

            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {seasonStoryCards.map((card) => (
                <Card
                  key={card.title}
                  interactive
                  tone={card.tone === "principle" ? "featured" : "default"}
                  className={card.span}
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

        {/* Release contents */}
        <section className="border-t border-border bg-surface-muted py-16 sm:py-24">
          <Container>
            <div className="max-w-2xl">
              <Badge variant="outline">This release</Badge>
              <h2 className="mt-4 font-display text-h2 font-extrabold text-ink">
                Inside this release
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
