import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { cn } from "@/lib/utils/cn";
import { Alert } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { buttonStyles, Button, IconButton } from "@/components/ui/button";
import {
  Card,
  CardBody,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/input";
import { Divider, DividerVertical } from "@/components/ui/divider";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { Input, PasswordInput, Select } from "@/components/ui/input";
import { MetricCard } from "@/components/ui/metric-card";
import { ProgressBar, ProgressRing } from "@/components/ui/progress";
import { Skeleton, SkeletonText } from "@/components/ui/skeleton";
import { StatusIndicator } from "@/components/ui/status-indicator";
import { Container } from "@/components/ui/container";
import {
  DialogDemo,
  DropdownDemo,
  ErrorStateDemo,
  FormControlsDemo,
  PaginationDemo,
  TabsDemo,
  ThemeDemo,
  ToastDemo,
  TooltipDemo,
} from "@/features/design-system/gallery";
import {
  CalendarDays,
  Check,
  CircleAlert,
  Clock,
  Flame,
  Heart,
  ListTodo,
  MapPin,
  PauseCircle,
  Route,
  Trophy,
  UserRound,
} from "lucide-react";

/**
 * Design-system reference — the living documentation of Yep's visual
 * language. Every future screen must be composed from what is shown
 * here (see docs/design-system.md).
 *
 * This is DEVELOPER DOCUMENTATION, not part of the public product:
 * ordinary users must never be presented with it (Stage 06 brand
 * rules). The page is not linked from any public surface and renders
 * a 404 unless it is explicitly enabled — locally via `next dev`, or
 * anywhere via YEP_ENABLE_DESIGN_SYSTEM=true. The source stays in the
 * repository so the documentation itself is never lost.
 */

/**
 * Server-side gate. Evaluated at build/prerender time for this static
 * page, so production deployments 404 it unless the flag is set.
 */
function designSystemEnabled(): boolean {
  return (
    process.env.NODE_ENV === "development" ||
    process.env.YEP_ENABLE_DESIGN_SYSTEM === "true"
  );
}

export const metadata: Metadata = {
  title: "Design system",
  description: "Yep's visual design system reference: tokens, components, patterns.",
  robots: { index: false, follow: false },
};

const typographyRows = [
  { role: "Display heading", spec: "Montserrat · ExtraBold · clamp(2.5–3.75rem)", sample: "text-display font-display font-extrabold" },
  { role: "Page heading", spec: "Montserrat · ExtraBold · clamp(2–2.75rem)", sample: "text-h1 font-display font-extrabold" },
  { role: "Section heading", spec: "Montserrat · ExtraBold · clamp(1.625–2.125rem)", sample: "text-h2 font-display font-extrabold" },
  { role: "Card heading", spec: "Montserrat · Bold · 1.125rem", sample: "text-h3 font-display font-bold" },
  { role: "Body", spec: "Nunito · Regular · 1rem / 1.6", sample: "text-base" },
  { role: "Supporting text", spec: "Nunito · Regular · 0.9375rem", sample: "text-[0.9375rem]" },
  { role: "Caption", spec: "Nunito · Regular · 0.75rem", sample: "text-caption text-ink-muted" },
  { role: "Eyebrow", spec: "Nunito · Bold · 0.75rem · uppercase", sample: "eyebrow" },
  { role: "Form label", spec: "Nunito · Bold · 0.875rem", sample: "text-sm font-bold" },
  { role: "Button", spec: "Nunito · Bold · sm/md/lg", sample: "" },
  { role: "Data label", spec: "Nunito · Bold · 0.75rem · uppercase", sample: "data-label" },
  { role: "Data value (metric)", spec: "Montserrat · ExtraBold · 1.75rem · tabular", sample: "data-value" },
];

const colourGroups = [
  {
    name: "Surfaces",
    tokens: [
      ["canvas", "Page background"],
      ["surface", "Cards"],
      ["surface-elevated", "Dialogs, popovers"],
      ["surface-muted", "Bands, subtle fills"],
      ["border", "Card borders"],
      ["border-strong", "Input borders"],
      ["divider", "Hairlines"],
    ],
  },
  {
    name: "Ink",
    tokens: [
      ["ink", "Primary text"],
      ["ink-secondary", "Body copy"],
      ["ink-muted", "Captions, timestamps"],
      ["accent", "Graphic accent"],
      ["accent-strong", "Links, primary button"],
      ["accent-soft", "Featured fills"],
    ],
  },
  {
    name: "Status",
    tokens: [
      ["positive", "Real progress"],
      ["positive-soft", "Success fills"],
      ["warning", "Caution"],
      ["warning-soft", "Caution fills"],
      ["danger", "Errors"],
      ["danger-soft", "Error fills"],
      ["info", "Neutral facts"],
      ["info-soft", "Info fills"],
    ],
  },
];

const spacingRows = [
  ["Space 1 (0.25rem)", "w-4 h-4", "Tight gaps inside controls"],
  ["Space 2 (0.5rem)", "w-8 h-8", "Label-to-control rhythm"],
  ["Space 4 (1rem)", "w-16 h-16", "Grid gap (--grid-gap)"],
  ["Space 6 (1.5rem)", "w-24 h-24", "Card padding (--space-card)"],
  ["Space 8 (2rem)", "w-32 h-32", "Card padding sm+ (--space-card-lg)"],
  ["Section rhythm", "py-16 sm:py-24", "--space-section: 4rem, 6rem on sm+"],
];

const radiusRows = [
  ["sm", "rounded-sm"],
  ["md / input / button", "rounded-md"],
  ["lg", "rounded-lg"],
  ["card", "rounded-card"],
  ["pill (badges)", "rounded-pill"],
];

const iconSet = [
  { icon: Check, name: "Check" },
  { icon: CircleAlert, name: "CircleAlert" },
  { icon: Clock, name: "Clock" },
  { icon: CalendarDays, name: "CalendarDays" },
  { icon: Route, name: "Route" },
  { icon: Trophy, name: "Trophy" },
  { icon: Flame, name: "Flame" },
  { icon: PauseCircle, name: "PauseCircle" },
  { icon: ListTodo, name: "ListTodo" },
  { icon: MapPin, name: "MapPin" },
  { icon: UserRound, name: "UserRound" },
  { icon: Heart, name: "Heart" },
];

function Section({
  id,
  eyebrow,
  title,
  description,
  children,
}: {
  id: string;
  eyebrow: string;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-20 py-12 first:pt-0">
      <p className="eyebrow">{eyebrow}</p>
      <h2 className="mt-2 font-display text-h2 font-extrabold text-ink">{title}</h2>
      {description ? (
        <p className="mt-3 max-w-2xl text-[0.9375rem] leading-relaxed text-ink-secondary">
          {description}
        </p>
      ) : null}
      <div className="mt-8">{children}</div>
    </section>
  );
}

function DemoPanel({
  title,
  children,
  wide,
}: {
  title: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    // min-w-0: grid items must be allowed to shrink below their
    // content's min-width or wide demos would blow out mobile tracks.
    // lg:col-span-2 (not sm): these grids only gain their second
    // column at lg — spanning 2 in a single-column grid would create
    // an implicit inflated track and horizontal overflow.
    <Card className={cn("min-w-0", wide && "lg:col-span-2")}>
      <CardBody className="p-5 sm:p-6">
        <p className="data-label">{title}</p>
        <div className="mt-4">{children}</div>
      </CardBody>
    </Card>
  );
}

export default function DesignSystemPage() {
  if (!designSystemEnabled()) notFound();

  return (
    <Container className="py-12 sm:py-16">
      <div className="mx-auto max-w-4xl">
        {/* Reference header */}
        <header>
          <Badge variant="accent">Internal reference &middot; developer docs</Badge>
          <h1 className="mt-6 font-display text-h1 font-extrabold text-ink">
            The Yep design system.
          </h1>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-ink-secondary">
            One coherent visual language for every Yep screen: off-white
            surfaces, deep-green ink, lemon-lime accents, rounded bento
            cards, Nunito and Montserrat, deliberate contrast and honest
            feedback. No gradients, no sparkle icons, no decorative noise.
            Full rules live in{" "}
            <code className="rounded-md border border-border bg-surface-muted px-1.5 py-0.5 text-sm font-bold text-ink">
              docs/design-system.md
            </code>{" "}
            in the repository.
          </p>
        </header>

        {/* ── Theming ─────────────────────────────────────────────── */}
        <Section
          id="theming"
          eyebrow="Theming"
          title="Light, dark and system"
          description="Themes are semantic tokens, never inverted colours. The choice is remembered on the device, and signed-in users get their account preference synced. Switch below and watch the whole page repaint."
        >
          <DemoPanel title="Theme switch">
            <ThemeDemo />
          </DemoPanel>
        </Section>

        {/* ── Typography ──────────────────────────────────────────── */}
        <Section
          id="typography"
          eyebrow="Typography"
          title="Nunito and Montserrat"
          description="Nunito carries the interface. Montserrat appears only where the brand needs presence: headings, metrics and editorial moments. Every role has one scale entry — no ad-hoc sizes."
        >
          <Card>
            <ul role="list" className="divide-y divide-divider">
              {typographyRows.map((row) => (
                <li key={row.role} className="flex flex-wrap items-baseline justify-between gap-2 px-6 py-4 sm:px-8">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-ink">{row.role}</p>
                    <p className="mt-0.5 text-xs text-ink-muted">{row.spec}</p>
                  </div>
                  <p className={row.sample}>
                    {row.role === "Button"
                      ? "Button label"
                      : row.role === "Data value (metric)"
                        ? "24"
                        : "Progress you can trust"}
                  </p>
                </li>
              ))}
            </ul>
          </Card>
        </Section>

        {/* ── Colour ──────────────────────────────────────────────── */}
        <Section
          id="colour"
          eyebrow="Colour"
          title="Semantic tokens, verified contrast"
          description="Components consume tokens, never raw hex values. Every text pair below passes WCAG AA in both themes — verified automatically by scripts/contrast-check.mjs. Values are the provisional palette pending the official brand colours."
        >
          <div className="grid gap-4 lg:grid-cols-3">
            {colourGroups.map((group) => (
              <Card key={group.name}>
                <CardBody className="p-5 sm:p-6">
                  <p className="data-label">{group.name}</p>
                  <ul role="list" className="mt-4 flex flex-col gap-2.5">
                    {group.tokens.map(([token, usage]) => (
                      <li key={token} className="flex items-center gap-3">
                        <span
                          aria-hidden="true"
                          className="h-7 w-7 shrink-0 rounded-md border border-border-strong"
                          style={{ background: `var(--${token})` }}
                        />
                        <span className="min-w-0">
                          <span className="block text-sm font-bold text-ink">{token}</span>
                          <span className="block text-xs text-ink-muted">{usage}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </CardBody>
              </Card>
            ))}
          </div>
          <p className="mt-4 text-xs leading-relaxed text-ink-muted">
            Status colours appear with a text label or icon — never colour
            alone. Warning is used for caution only, never decoration.
          </p>
        </Section>

        {/* ── Spacing & layout ────────────────────────────────────── */}
        <Section
          id="spacing"
          eyebrow="Spacing & layout"
          title="Rhythm and boundaries"
          description="Spacing comes from the 4px Tailwind scale with semantic aliases for card padding, grid gaps and section rhythm. Breakpoints: sm 640px, md 768px, lg 1024px, xl 1280px. Content maxes at 72rem (--layout-content-max); forms at 42rem."
        >
          <div className="grid gap-4 lg:grid-cols-2">
            <DemoPanel title="Spacing scale" wide>
              <ul role="list" className="flex flex-col gap-3">
                {spacingRows.map(([label, box, usage]) => (
                  <li key={label} className="flex items-center gap-4">
                    <span aria-hidden="true" className={`${box} rounded-md border border-accent-border bg-accent-soft`} />
                    <span className="min-w-0">
                      <span className="block text-sm font-bold text-ink">{label}</span>
                      <span className="block text-xs text-ink-muted">{usage}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </DemoPanel>
            <DemoPanel title="Shape">
              <div className="flex flex-wrap items-end gap-3">
                {radiusRows.map(([label, utility]) => (
                  <div key={label} className="text-center">
                    <span aria-hidden="true" className={`block h-16 w-16 border border-border-strong bg-surface-muted ${utility}`} />
                    <span className="mt-1.5 block text-xs font-bold text-ink-secondary">{label}</span>
                  </div>
                ))}
              </div>
              <p className="mt-5 text-xs leading-relaxed text-ink-muted">
                Elevation is sparing: shadow-card for resting cards,
                shadow-lift for interactive hover, shadow-dialog for
                overlays. Nothing floats without a reason.
              </p>
              <div className="mt-4 flex flex-wrap gap-4">
                <div className="h-12 w-32 rounded-card border border-border bg-surface shadow-card" />
                <div className="h-12 w-32 rounded-card border border-border bg-surface shadow-lift" />
                <div className="h-12 w-32 rounded-card border border-border bg-surface shadow-dialog" />
              </div>
            </DemoPanel>
          </div>
        </Section>

        {/* ── Buttons ─────────────────────────────────────────────── */}
        <Section
          id="buttons"
          eyebrow="Buttons"
          title="Actions and states"
          description="Primary for the one main action per view, secondary and outline for supporting choices, tertiary for quiet inline actions, danger only for destructive intents. Loading replaces the label honestly — never claim a result before it exists."
        >
          <div className="grid gap-4 lg:grid-cols-2">
            <DemoPanel title="Variants">
              <div className="flex flex-wrap items-center gap-3">
                <Button variant="primary">Primary</Button>
                <Button variant="secondary">Secondary</Button>
                <Button variant="tertiary">Tertiary</Button>
                <Button variant="outline">Outline</Button>
                <Button variant="danger">Destructive</Button>
              </div>
            </DemoPanel>
            <DemoPanel title="Sizes and icon-only">
              <div className="flex flex-wrap items-center gap-3">
                <Button size="sm">Small</Button>
                <Button size="md">Medium</Button>
                <Button size="lg">Large</Button>
                <IconButton aria-label="Preview scene" variant="secondary">
                  <ListTodo size={18} strokeWidth={2.25} aria-hidden="true" />
                </IconButton>
              </div>
            </DemoPanel>
            <DemoPanel title="Interaction states">
              <div className="flex flex-wrap items-center gap-3">
                <Button>Default</Button>
                <Button disabled>Disabled</Button>
                <Button aria-disabled>Disabled + focusable</Button>
                <Button loading>Loading</Button>
              </div>
              <p className="mt-4 text-xs leading-relaxed text-ink-muted">
                Focus is a 2px ember ring with offset, visible on every
                interactive element. Touch targets are at least 40px (44px+
                at md and above).
              </p>
            </DemoPanel>
            <DemoPanel title="Links styled as buttons">
              <div className="flex flex-wrap items-center gap-3">
                <Link href="#buttons" className={buttonStyles("primary", "md")}>
                  Link button
                </Link>
                <Link href="#buttons" className="text-sm font-bold text-accent-strong hover:underline">
                  Inline link
                </Link>
              </div>
            </DemoPanel>
          </div>
        </Section>

        {/* ── Cards ───────────────────────────────────────────────── */}
        <Section
          id="cards"
          eyebrow="Cards"
          title="The bento language"
          description="Rounded rectangles with intentional proportion and weight. Not everything is a card — grouping should make content clearer, not boxier. Featured tone is used sparingly: one emphasised card per view."
        >
          <div className="grid gap-4 md:grid-cols-2">
            <DemoPanel title="Standard card">
              <Card>
                <CardHeader
                  title="A standard card"
                  description="CardHeader, CardBody and CardFooter keep padding consistent."
                />
                <CardBody>
                  <p className="text-sm leading-relaxed text-ink-secondary">
                    Content inside keeps the same rhythm across screens.
                  </p>
                </CardBody>
                <CardFooter>
                  <Button size="sm" variant="secondary">Header action</Button>
                </CardFooter>
              </Card>
            </DemoPanel>
            <DemoPanel title="Featured + interactive">
              <Card tone="featured">
                <CardBody>
                  <Badge variant="accent">Featured</Badge>
                  <h3 className="mt-3 font-display text-h3 font-bold text-ink">
                    Today&apos;s scene is ready
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink">
                    Featured cards carry the most important content, with the
                    accent surface and a single strong action.
                  </p>
                  <div className="mt-5 flex flex-wrap items-center gap-3">
                    <Button size="sm">Open scene</Button>
                    <Button size="sm" variant="secondary">Later</Button>
                  </div>
                </CardBody>
              </Card>
              <Card interactive className="mt-4">
                <CardBody className="p-5 sm:p-6">
                  <p className="text-sm font-bold text-ink">Interactive card</p>
                  <p className="mt-1 text-sm text-ink-secondary">
                    Hover lifts by 2px with the soft shadow — feedback, not
                    decoration.
                  </p>
                </CardBody>
              </Card>
            </DemoPanel>
            <DemoPanel title="Metric card">
              <div className="grid gap-4 sm:grid-cols-2">
                <MetricCard label="Scenes completed" value="24" hint="This season, as recorded" />
                <MetricCard
                  label="Current streak"
                  value="6 days"
                  hint="Honest counting: pauses never erase history"
                  featured
                />
              </div>
            </DemoPanel>
            <DemoPanel title="Empty and error states">
              <div className="rounded-card border border-border bg-surface">
                <EmptyState
                  icon={CalendarDays}
                  title="No scenes yet"
                  body="When this season starts, each day's scene appears here."
                  action={<Button size="sm">Plan the first scene</Button>}
                />
              </div>
              <div className="mt-4">
                <ErrorStateDemo />
              </div>
            </DemoPanel>
          </div>
        </Section>

        {/* ── Forms ───────────────────────────────────────────────── */}
        <Section
          id="forms"
          eyebrow="Forms"
          title="Inputs that respect people"
          description="Every control has labels, hints, validation messages, disabled and focus states, and a required marker that is real text. Errors are announced; nothing relies on colour alone."
        >
          <div className="grid gap-4 lg:grid-cols-2">
            <DemoPanel title="Text controls">
              <div className="flex flex-col gap-5">
                <Field label="Display name" htmlFor="ds-name" hint="How Yep greets you.">
                  <Input id="ds-name" placeholder="e.g. Alex Mokoena" />
                </Field>
                <Field label="Email address" htmlFor="ds-email" error="Enter a valid email address.">
                  <Input id="ds-email" type="email" defaultValue="not-an-email" invalid />
                </Field>
                <Field label="Password" htmlFor="ds-password" hint="Show/hide is a real button.">
                  <PasswordInput id="ds-password" placeholder="At least 8 characters" />
                </Field>
                <Field label="Time zone" htmlFor="ds-tz">
                  <Select id="ds-tz" defaultValue="Africa/Johannesburg">
                    <option>Africa/Johannesburg</option>
                    <option>Europe/London</option>
                    <option>Asia/Tokyo</option>
                  </Select>
                </Field>
                <Field label="Blocked input" htmlFor="ds-disabled">
                  <Input id="ds-disabled" disabled defaultValue="Unavailable in this release" />
                </Field>
              </div>
            </DemoPanel>
            <DemoPanel title="Choices, dates and search">
              <FormControlsDemo />
            </DemoPanel>
            <DemoPanel title="Required indicators" wide>
              <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:gap-8">
                <div className="flex-1">
                  <Field label="Plan name" htmlFor="ds-required">
                    <Input id="ds-required" placeholder="Required (asterisk shown)" />
                  </Field>
                </div>
                <div className="flex-1">
                  <Field label="Nickname" htmlFor="ds-optional" optional>
                    <Input id="ds-optional" placeholder="Optional (explicit text)" />
                  </Field>
                </div>
                <div className="sm:w-56">
                  <Checkbox
                    id="ds-terms"
                    label="I agree to the terms and the privacy policy."
                  />
                </div>
              </div>
            </DemoPanel>
          </div>
        </Section>

        {/* ── Feedback ────────────────────────────────────────────── */}
        <Section
          id="feedback"
          eyebrow="Feedback"
          title="Status, progress and toasts"
          description="Every meaningful action gets honest feedback: inline alerts for forms, toasts for async outcomes, skeletons while loading, and progress that reflects recorded reality."
        >
          <div className="grid gap-4 lg:grid-cols-2">
            <DemoPanel title="Alerts">
              <div className="flex flex-col gap-3">
                <Alert variant="success" title="Profile saved">
                  Your details are up to date across Yep.
                </Alert>
                <Alert variant="warning" title="Email not verified yet">
                  Verify to keep the account fully active.
                </Alert>
                <Alert variant="error" title="Couldn't sign you in">
                  Check your email and password, then try again.
                </Alert>
                <Alert variant="info" title="Season starts Monday">
                  Your first scene will be waiting.
                </Alert>
              </div>
            </DemoPanel>
            <DemoPanel title="Status indicators and badges">
              <div className="flex flex-col gap-3">
                <StatusIndicator variant="positive">On track</StatusIndicator>
                <StatusIndicator variant="warning">Waiting on a reply</StatusIndicator>
                <StatusIndicator variant="danger">Fell behind — plan adjusted</StatusIndicator>
                <StatusIndicator variant="info">Season finale next week</StatusIndicator>
                <StatusIndicator variant="neutral">Draft</StatusIndicator>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Badge>Neutral</Badge>
                  <Badge variant="accent">Accent</Badge>
                  <Badge variant="positive">Positive</Badge>
                  <Badge variant="warning">Warning</Badge>
                  <Badge variant="danger">Danger</Badge>
                  <Badge variant="info">Info</Badge>
                  <Badge variant="outline">Outline</Badge>
                </div>
              </div>
            </DemoPanel>
            <DemoPanel title="Progress">
              <div className="flex flex-col gap-5">
                <ProgressBar label="Season progress" value={62} showValue />
                <ProgressBar label="Episode progress" value={4} max={7} size="sm" />
                <div className="flex items-center gap-6">
                  <ProgressRing label="Weekly scenes" value={5} max={7} showValue />
                  <ProgressRing label="Season milestones" value={9} max={12} size="lg" showValue />
                  <ProgressRing label="Today" value={100} size="sm" showValue />
                </div>
              </div>
            </DemoPanel>
            <DemoPanel title="Toasts (live)">
              <ToastDemo />
              <p className="mt-4 text-xs leading-relaxed text-ink-muted">
                Toasts auto-dismiss after 5 seconds (errors 6.5), pause on
                hover, stack to three, and are announced politely — errors
                assertively.
              </p>
            </DemoPanel>
            <DemoPanel title="Loading states">
              <div className="flex flex-col gap-4" aria-busy="true">
                <span className="sr-only">Loading content</span>
                <Skeleton className="h-6 w-52" />
                <SkeletonText lines={3} />
                <div className="flex items-center gap-4">
                  <Skeleton className="h-11 w-32 rounded-button" />
                  <Skeleton className="h-11 w-24 rounded-button" />
                </div>
              </div>
            </DemoPanel>
            <DemoPanel title="Tabs, pagination and dividers" wide>
              <TabsDemo />
              <Divider className="my-6" />
              <div className="flex items-center gap-4">
                <span className="text-sm font-semibold text-ink-secondary">Row</span>
                <DividerVertical />
                <span className="text-sm font-semibold text-ink-secondary">Separator</span>
                <DividerVertical />
                <span className="text-sm font-semibold text-ink-secondary">Column</span>
              </div>
              <Divider className="my-6" />
              <PaginationDemo />
            </DemoPanel>
          </div>
        </Section>

        {/* ── Overlays ────────────────────────────────────────────── */}
        <Section
          id="overlays"
          eyebrow="Overlays"
          title="Dialogs, menus and tooltips"
          description="Built on platform behaviour: native dialog focus management, ARIA menu keyboard patterns, tooltips on hover and focus. Destructive actions confirm first — nothing fires accidentally."
        >
          <div className="grid gap-4 lg:grid-cols-2">
            <DemoPanel title="Dialog and confirm" wide>
              <DialogDemo />
            </DemoPanel>
            <DemoPanel title="Dropdown menu">
              <DropdownDemo />
            </DemoPanel>
            <DemoPanel title="Tooltip">
              <TooltipDemo />
            </DemoPanel>
            <DemoPanel title="Avatar">
              <div className="flex items-center gap-4">
                <Avatar name="Alex Mokoena" size="sm" />
                <Avatar name="Alex Mokoena" size="md" />
                <Avatar name="Thandi Dlamini" size="lg" />
                <Avatar size="xl" />
                <span className="text-xs leading-relaxed text-ink-muted">
                  Sizes sm–xl; initials fallback; private images render
                  through signed URLs.
                </span>
              </div>
            </DemoPanel>
          </div>
        </Section>

        {/* ── Icons ───────────────────────────────────────────────── */}
        <Section
          id="icons"
          eyebrow="Iconography"
          title="One family: Lucide"
          description="Single icon family, consistent 24px grid and stroke weight, sized 16–22px in the interface. Icons support text labels, never replace them. Sparkle icons and AI decoration are prohibited by the design direction."
        >
          <Card>
            <CardBody>
              <ul role="list" className="grid grid-cols-3 gap-x-4 gap-y-6 sm:grid-cols-6">
                {iconSet.map(({ icon: Icon, name }) => (
                  <li key={name} className="flex flex-col items-center gap-2 text-center">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full border border-border bg-surface-muted text-ink-secondary">
                      <Icon size={20} strokeWidth={2} aria-hidden="true" />
                    </span>
                    <span className="text-xs font-semibold text-ink-secondary">{name}</span>
                  </li>
                ))}
              </ul>
            </CardBody>
          </Card>
        </Section>

        {/* ── Motion ──────────────────────────────────────────────── */}
        <Section
          id="motion"
          eyebrow="Motion"
          title="Only what helps"
          description="Three durations and one easing curve: fast 150ms for small state changes, standard 200ms for controls, slow 320ms for progress fills. Everything respects prefers-reduced-motion, and the in-app 'reduce motion' preference applies the same restraint everywhere."
        >
          <div className="grid gap-4 sm:grid-cols-3">
            <DemoPanel title="Fast — 150ms">
              <p className="text-sm leading-relaxed text-ink-secondary">
                Hover colours, tooltip fade, small toggles.
              </p>
            </DemoPanel>
            <DemoPanel title="Standard — 200ms">
              <p className="text-sm leading-relaxed text-ink-secondary">
                Buttons, inputs, card lift, dialog entrance.
              </p>
            </DemoPanel>
            <DemoPanel title="Slow — 320ms">
              <p className="text-sm leading-relaxed text-ink-secondary">
                Progress fills and page-level state changes.
              </p>
            </DemoPanel>
          </div>
        </Section>

        {/* ── Product patterns ────────────────────────────────────── */}
        <Section
          id="patterns"
          eyebrow="Product patterns"
          title="Visual patterns future features will use"
          description="Reusable compositions for the Season Story, Today's Scene, progress, detours, the Waiting Room and the Template Library. The modules themselves arrive in their own stages — only the patterns exist here."
        >
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {/* Season card */}
            <Card>
              <CardBody>
                <Badge variant="accent">Season pattern</Badge>
                <h3 className="mt-3 font-display text-h3 font-bold text-ink">
                  Season 1 &middot; Reinvention
                </h3>
                <p className="mt-1 text-xs text-ink-muted">
                  Week 7 of 13 &middot; 3 milestones ahead
                </p>
                <div className="mt-4">
                  <ProgressBar label="Season progress" value={52} showValue />
                </div>
                <ul role="list" className="mt-4 flex flex-col gap-2 text-sm text-ink-secondary">
                  <li className="flex items-center gap-2">
                    <Check size={16} strokeWidth={2.5} aria-hidden="true" className="shrink-0 text-positive" />
                    Midpoint checkpoint reached
                  </li>
                  <li className="flex items-center gap-2">
                    <Clock size={16} strokeWidth={2} aria-hidden="true" className="shrink-0 text-ink-muted" />
                    Finale presentation, week 13
                  </li>
                </ul>
              </CardBody>
            </Card>

            {/* Next-move card */}
            <Card tone="featured">
              <CardBody>
                <Badge variant="accent">Today&apos;s scene</Badge>
                <h3 className="mt-3 font-display text-h3 font-bold text-ink">
                  Draft the season finale outline
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink">
                  One focused block, chosen for today. Your next move — not a
                  wall of tasks.
                </p>
                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <Button size="sm">Start scene</Button>
                  <Button size="sm" variant="secondary">Choose another</Button>
                </div>
              </CardBody>
            </Card>

            {/* Timeline entry */}
            <Card>
              <CardBody>
                <Badge>Timeline of Proof</Badge>
                <ol role="list" className="mt-4 flex flex-col gap-4">
                  <li className="flex gap-3">
                    <span aria-hidden="true" className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-positive" />
                    <div>
                      <p className="text-sm font-bold text-ink">Completed the 10k foundation run</p>
                      <p className="text-xs text-ink-muted">Tuesday &middot; recorded by you</p>
                    </div>
                  </li>
                  <li className="flex gap-3">
                    <span aria-hidden="true" className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-positive" />
                    <div>
                      <p className="text-sm font-bold text-ink">Booked the coaching session</p>
                      <p className="text-xs text-ink-muted">Last Friday &middot; with receipt</p>
                    </div>
                  </li>
                  <li className="flex gap-3">
                    <span aria-hidden="true" className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full border border-border-strong bg-surface-muted" />
                    <div>
                      <p className="text-sm font-bold text-ink">Deliver portfolio update</p>
                      <p className="text-xs text-ink-muted">Planned &middot; not yet real</p>
                    </div>
                  </li>
                </ol>
              </CardBody>
            </Card>

            {/* Waiting room */}
            <Card>
              <CardBody>
                <Badge variant="warning">Waiting Room</Badge>
                <h3 className="mt-3 font-display text-h3 font-bold text-ink">
                  Blocked: venue confirmation
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                  The showcase scene waits on the venue&apos;s reply. A gentle
                  follow-up is scheduled — nothing is lost while waiting.
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <StatusIndicator variant="warning">Waiting 3 days</StatusIndicator>
                  <Button size="sm" variant="secondary">Send follow-up</Button>
                </div>
              </CardBody>
            </Card>

            {/* Template preview */}
            <Card interactive>
              <CardBody>
                <div className="flex items-center justify-between gap-3">
                  <Badge variant="outline">Template</Badge>
                  <Badge variant="positive">Selected</Badge>
                </div>
                <h3 className="mt-3 font-display text-h3 font-bold text-ink">
                  First 10k in 12 weeks
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                  A season arc with weekly episodes, a midpoint checkpoint and
                  an honest taper. Browsing templates never costs AI credits.
                </p>
              </CardBody>
              <CardFooter>
                <span className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
                  Health &middot; Beginner
                </span>
              </CardFooter>
            </Card>

            {/* Detour preview */}
            <Card>
              <CardBody>
                <Badge variant="info">Detour pattern</Badge>
                <h3 className="mt-3 font-display text-h3 font-bold text-ink">
                  Plan change proposed
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                  Your evening scenes keep slipping. Yep proposes moving them
                  to mornings — nothing changes until you approve it.
                </p>
                <div className="mt-4 flex flex-col gap-2 text-sm">
                  <p className="flex items-center gap-2 text-ink-muted line-through">
                    <PauseCircle size={15} aria-hidden="true" className="shrink-0" />
                    Evenings, 3× per week
                  </p>
                  <p className="flex items-center gap-2 font-bold text-ink">
                    <Route size={15} aria-hidden="true" className="shrink-0 text-accent-strong" />
                    Mornings, 2× per week + weekend block
                  </p>
                </div>
                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <Button size="sm">Approve change</Button>
                  <Button size="sm" variant="secondary">Keep current plan</Button>
                </div>
              </CardBody>
            </Card>
          </div>
        </Section>

        {/* ── Accessibility ───────────────────────────────────────── */}
        <Section
          id="accessibility"
          eyebrow="Accessibility"
          title="Built in, not bolted on"
          description="The component library encodes the standard: keyboard-complete interactions, visible focus, semantic HTML, labelled dialogs, announced errors, reduced-motion support, scalable text and 40px+ touch targets."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <DemoPanel title="Keyboard">
              <ul role="list" className="flex flex-col gap-2 text-sm leading-relaxed text-ink-secondary">
                <li>Tab reaches every control; focus is always visible.</li>
                <li>Dialogs trap focus and restore it on close; Escape closes.</li>
                <li>Menus: arrows move, Home/End jump, Escape returns focus.</li>
                <li>Tabs and pagination follow the ARIA keyboard patterns.</li>
              </ul>
            </DemoPanel>
            <DemoPanel title="Perception">
              <ul role="list" className="flex flex-col gap-2 text-sm leading-relaxed text-ink-secondary">
                <li>All text pairs pass WCAG AA in both themes (automated check).</li>
                <li>Status is dot + label; never colour alone.</li>
                <li>Errors use role=&quot;alert&quot;; async outcomes use live regions.</li>
                <li>Reduced motion is honoured from the system and in-app.</li>
              </ul>
            </DemoPanel>
          </div>
        </Section>
      </div>
    </Container>
  );
}
