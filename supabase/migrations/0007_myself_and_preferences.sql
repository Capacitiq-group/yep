-- ═══════════════════════════════════════════════════════════════════════
-- 0007 — Myself: personal profile & experience preferences; editable
--        personalised template copies (Parallel Workstream 3).
--
-- Scope:
--   A. user_profiles.bio            — optional short personal introduction.
--   B. user_preferences             — experience columns with working
--                                     effects (density, motivational
--                                     messages, informational prompts,
--                                     default landing, date presentation).
--   C. user_template_selections     — users may edit the CONTENT of their
--                                     own personalised copies (plan name,
--                                     outcome, rhythm, target date,
--                                     milestones, activities). The status
--                                     lifecycle ('selected' → 'converted'
--                                     / 'dismissed') stays server-only:
--                                     it is deliberately NOT in the
--                                     client column grant.
--
-- Everything else about the existing schema is untouched: RLS boundaries,
-- cascades, the transactional Season-creation RPC and duplicate
-- prevention are exactly as migration 0006 left them.
-- ═══════════════════════════════════════════════════════════════════════

-- ──────────────────────────────────────────────────────────────────────
-- A. user_profiles.bio — optional short personal introduction
-- ──────────────────────────────────────────────────────────────────────

alter table public.user_profiles
  add column bio text;

-- A short introduction, not an essay: the form and service trim to 280.
alter table public.user_profiles
  add constraint profiles_bio_length_check
    check (bio is null or char_length(bio) <= 280);

comment on column public.user_profiles.bio is
  'Optional short personal introduction, edited by the user in Myself. Rows are RLS-private — nothing here is published to other users in this release.';

-- Extend the owner''s column grant so bio is client-writable like the
-- other profile fields. account_status / audit columns stay closed.
grant update (bio) on public.user_profiles to authenticated;

-- ──────────────────────────────────────────────────────────────────────
-- B. user_preferences — experience columns (each has a working effect)
-- ──────────────────────────────────────────────────────────────────────

create type public.user_density as enum ('spacious', 'compact');

create type public.user_landing_destination as enum ('now', 'seasons', 'templates');

create type public.user_date_style as enum ('day_month_year', 'month_day_year', 'iso');

alter table public.user_preferences
  add column density                public.user_density            not null default 'spacious',
  add column motivational_messages  boolean                        not null default true,
  add column informational_prompts  boolean                        not null default true,
  add column default_landing        public.user_landing_destination not null default 'now',
  add column date_style             public.user_date_style         not null default 'day_month_year';

comment on column public.user_preferences.density is
  'How much room the interface gives content: ''spacious'' (default) or ''compact''. Applied to the document root via data-density and the shared spacing utilities.';
comment on column public.user_preferences.motivational_messages is
  'When false, optional encouragement copy (library header line, empty-state voices) is hidden — the interface states facts without commentary.';
comment on column public.user_preferences.informational_prompts is
  'When false, in-app hints and gentle nudges (e.g. the email-verification reminder in Myself) are hidden. Nothing functional depends on them.';
comment on column public.user_preferences.default_landing is
  'Where the legacy /app redirect and signed-in entry points take the user: now (default), seasons or templates.';
comment on column public.user_preferences.date_style is
  'How dates are presented: day_month_year (12 March 2026, default), month_day_year (March 12, 2026) or iso (2026-03-12). Honoured by the shared formatUserDate helper wherever dates are shown.';

-- user_preferences already grants row-level UPDATE to the owner (and the
-- update policy exists), so the new columns are writable without new
-- grants. Column additions keep existing rows valid via defaults.

-- ──────────────────────────────────────────────────────────────────────
-- C. user_template_selections — editable personalised copies
-- ──────────────────────────────────────────────────────────────────────

-- Content columns only: identity (user_id), the source template
-- (template_id, template_name_snapshot), lifecycle (status) and audit
-- timestamps remain outside the client grant, so a personalised copy
-- can never silently change owner, origin or lifecycle state from the
-- browser. Status transitions run through the server (and the Stage 08
-- RPC) exclusively.
grant update (plan_name, desired_outcome, planning_frequency, target_date,
              milestones, activities)
  on public.user_template_selections to authenticated;

create policy "selections: update own"
  on public.user_template_selections
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

comment on policy "selections: update own" on public.user_template_selections is
  'A user may edit the content of their own personalised copy. The service layer refuses edits once a copy has become a Season, and the status / template / owner columns are not client-writable.';

-- Lifecycle transitions (selected ⇄ dismissed) also stay server-only.
-- The RPC verifies ownership from the JWT identity, refuses converted
-- copies (their lifecycle belongs to the Season engine and the
-- duplicate-prevention indexes) and accepts only the two reversible
-- states. Same shape as the Stage 08 create/convert functions.
create or replace function public.set_template_selection_status(
  p_selection_id uuid,
  p_status text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  caller uuid := auth.uid();
begin
  if caller is null then
    raise exception '42501: not authenticated';
  end if;

  if p_status not in ('selected', 'dismissed') then
    raise exception '22023: status must be ''selected'' or ''dismissed''';
  end if;

  if not exists (
    select 1 from public.user_template_selections
      where id = p_selection_id and user_id = caller
  ) then
    raise exception 'P0002: selection not found for this user';
  end if;

  if exists (
    select 1 from public.user_template_selections
      where id = p_selection_id and user_id = caller and status = 'converted'
  ) then
    raise exception 'P0001: selection already converted to a Season';
  end if;

  update public.user_template_selections
    set status = p_status,
        updated_at = now()
    where id = p_selection_id and user_id = caller;
end;
$$;

revoke all on function public.set_template_selection_status(uuid, text)
  from public, anon;
grant execute on function public.set_template_selection_status(uuid, text)
  to authenticated;

comment on function public.set_template_selection_status(uuid, text) is
  'Workstream 3: reversible lifecycle transition for personalised template copies. SECURITY DEFINER with JWT identity: foreign selections are refused, converted copies are frozen, and only ''selected'' ⇄ ''dismissed'' are accepted. Content edits use the column grant directly; no other state can be set.';
