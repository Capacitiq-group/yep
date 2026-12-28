import Link from "next/link";
import { notFound } from "next/navigation";
import { io } from "next/cache";

import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/layout/app/page-header";
import { PersonaliseForm } from "@/features/templates/components/personalise-form";
import { getTemplate } from "@/features/templates/library";
import { getTemplateCategory } from "@/features/templates/data/categories";
import { requireUser } from "@/server/auth/session";

export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const template = getTemplate(slug);
  return {
    title: template ? `Use ${template.name}` : "Template not found",
    description: template
      ? `Personalise your own copy of ${template.name}.`
      : undefined,
  };
}

/**
 * "Use this template" (Stage 06) — the personalisation step. The user
 * shapes a copy of the template (name, outcome, rhythm, target date,
 * which milestones and activities to keep) and saves it to their own
 * account. The shared template is read-only by construction: nothing
 * in this flow writes anywhere near the catalogue.
 *
 * The save is the honest Stage 07 handoff: a `user_template_selections`
 * row the plan-building engine will consume — no fake plan, no fake
 * progress is created here.
 */
export default async function UseTemplatePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await io();
  // Guard the flow even though the layout already did: the identity
  // itself is re-derived inside the server action on submit.
  await requireUser("/app/templates");
  const { slug } = await params;
  const template = getTemplate(slug);
  if (!template) {
    notFound();
  }

  const category = getTemplateCategory(template.categoryId);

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
          <Link
            href={`/app/templates/${template.slug}`}
            className="font-bold text-ink-secondary hover:text-ink hover:underline"
          >
            {template.name}
          </Link>
          <span aria-hidden="true" className="text-ink-muted">
            /
          </span>
          <span aria-current="page" className="font-bold text-ink">
            Make it yours
          </span>
        </nav>

        <header className="flex flex-col gap-2">
          <p className="eyebrow">{category.name}</p>
          <PageHeader
            title={`Make "${template.name}" yours`}
            description="A template is a starting point, not a fixed commitment. Change anything below — the original template stays untouched."
          />
        </header>

        <PersonaliseForm template={template} />
      </div>
    </Container>
  );
}
