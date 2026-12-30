import Link from "next/link";
import { notFound } from "next/navigation";
import { io } from "next/cache";
import { CircleCheck } from "lucide-react";

import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/layout/app/page-header";
import { Card } from "@/components/ui/card";
import { buttonStyles } from "@/components/ui/button";
import { EditCopyForm } from "@/features/templates/components/edit-copy-form";
import { getTemplate } from "@/features/templates/library";
import { formatUserDate } from "@/features/settings/experience";
import { getPreferences } from "@/server/auth/profile-service";
import { getTemplateSelection } from "@/server/templates/service";
import { requireUser } from "@/server/auth/session";

export const instant = false;

export async function generateMetadata() {
  return {
    title: "Edit your personalised template",
    description:
      "Adjust the name, outcome, milestones and activities of your own copy.",
  };
}

/**
 * Edit a personalised template copy (Workstream 3).
 *
 * Ownership is enforced by the read (getTemplateSelection is scoped to
 * the session user — another user's copy id simply "does not exist").
 * Copies that already became a Season are frozen: the page explains
 * that honestly instead of offering a form that would desync the
 * Season, and points the user at the Season itself.
 */
export default async function EditCopyPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await io();
  const user = await requireUser("/app/templates");
  const { id } = await params;

  const selection = await getTemplateSelection(user.id, id);
  if (!selection) {
    notFound();
  }

  const template = getTemplate(selection.templateId);
  const preferences = await getPreferences(user.id);
  const dateStyle = preferences?.date_style ?? "day_month_year";

  return (
    <Container className="py-8 sm:py-10 lg:py-12">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-8">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-sm">
          <Link
            href="/app/templates"
            className="font-bold text-ink-secondary hover:text-ink hover:underline"
          >
            Template Library
          </Link>
          <span aria-hidden="true" className="text-ink-muted">
            /
          </span>
          {template ? (
            <Link
              href={`/app/templates/${template.slug}`}
              className="font-bold text-ink-secondary hover:text-ink hover:underline"
            >
              {template.name}
            </Link>
          ) : (
            <span className="font-bold text-ink-secondary">
              {selection.templateName}
            </span>
          )}
          <span aria-hidden="true" className="text-ink-muted">
            /
          </span>
          <span aria-current="page" className="font-bold text-ink">
            Edit your copy
          </span>
        </nav>

        <header className="flex flex-col gap-2">
          <p className="eyebrow">{selection.templateName}</p>
          <PageHeader
            title={selection.planName}
            description="Your personalised copy — adjust the name, outcome, rhythm and the parts you keep."
          />
          <p className="text-sm text-ink-muted">
            Saved {formatUserDate(selection.createdAt, dateStyle) ?? "—"} ·{" "}
            {selection.milestones.length}{" "}
            {selection.milestones.length === 1 ? "milestone" : "milestones"} ·{" "}
            {selection.activities.length}{" "}
            {selection.activities.length === 1 ? "activity" : "activities"}
          </p>
        </header>

        {selection.status === "converted" ? (
          <Card tone="featured">
            <div className="p-6 sm:p-8">
              <div className="flex items-center gap-3">
                <CircleCheck
                  size={20}
                  strokeWidth={2.25}
                  aria-hidden="true"
                  className="text-positive"
                />
                <h2 className="font-display text-h3 font-bold text-ink">
                  This copy already became a Season
                </h2>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
                Everything you kept was carried into a real Season, which now
                has its own life on your account. Editing the copy here would
                quietly drift away from the Season, so it stays frozen — make
                your changes in the Season itself.
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <Link href="/app/seasons" className={buttonStyles("primary", "md")}>
                  Open My Seasons
                </Link>
                <Link href="/app/templates" className={buttonStyles("secondary", "md")}>
                  Back to the Template Library
                </Link>
              </div>
            </div>
          </Card>
        ) : template ? (
          <EditCopyForm template={template} selection={selection} />
        ) : (
          <Card>
            <div className="p-6 sm:p-8">
              <h2 className="font-display text-h3 font-bold text-ink">
                The original template has left the library
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
                Your copy keeps everything you saved — you can still start a
                Season from it. Because the template it came from is no longer
                offered, its milestones and activities can no longer be
                re-edited here.
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <Link
                  href={`/app/seasons/new/template/${selection.id}`}
                  className={buttonStyles("primary", "md")}
                >
                  Start your Season from this copy
                </Link>
                <Link href="/app/templates" className={buttonStyles("secondary", "md")}>
                  Back to the Template Library
                </Link>
              </div>
            </div>
          </Card>
        )}
      </div>
    </Container>
  );
}
