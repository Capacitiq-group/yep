#!/usr/bin/env node
/**
 * Yep — database migration & RLS test harness.
 *
 * Verifies the SQL migrations and RLS policies against a real
 * PostgreSQL server by emulating the Supabase environment (auth schema,
 * storage schema, anon/authenticated/service_role roles). Every
 * security claim this stage makes about the database is asserted here
 * against actual query results, not by inspection.
 *
 * Modes:
 *   local  (default) — creates a throwaway database, applies the
 *          Supabase stub + every migration in supabase/migrations/, runs
 *          the full assertion suite, drops the database.
 *          Server location: YEP_DB_TEST_HOST (default /tmp unix socket),
 *          YEP_DB_TEST_PORT (default 5433), YEP_DB_TEST_USER (default
 *          postgres). Any PostgreSQL 15+ works — no Docker needed.
 *   remote — YEP_DB_TEST_REMOTE=1 with DATABASE_URL pointing at a real
 *          Supabase Postgres connection string (Project Settings →
 *          Database → Connection string → URI). Applies migrations that
 *          are missing, runs the assertions with fresh UUIDs and cleans
 *          up after itself. The stub is skipped: the Supabase
 *          environment already exists.
 *
 * Usage: node supabase/tests/run-local-tests.mjs
 */

import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "pg";

const here = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(here, "..", "migrations");

const REMOTE = process.env.YEP_DB_TEST_REMOTE === "1";
const TEST_DB = "yep_migration_tests";

const localBase = {
  host: process.env.YEP_DB_TEST_HOST ?? "/tmp",
  port: Number(process.env.YEP_DB_TEST_PORT ?? 5433),
  user: process.env.YEP_DB_TEST_USER ?? "postgres",
  database: process.env.YEP_DB_TEST_DB ?? "postgres",
};

// ── Assertion bookkeeping ──────────────────────────────────────────────
let passed = 0;
let failed = 0;
const failures = [];

function pass(label) {
  passed += 1;
  console.log(`  ✓ ${label}`);
}

function fail(label, detail) {
  failed += 1;
  failures.push({ label, detail });
  console.error(`  ✗ ${label}`);
  if (detail) console.error(`      ${detail}`);
}

function section(name) {
  console.log(`\n${name}`);
}

/** Run a query, mapping errors so assertions can match SQLSTATE. */
async function attempt(client, text, values = []) {
  try {
    const result = await client.query(text, values);
    return { ok: true, result };
  } catch (error) {
    return { ok: false, error };
  }
}

function describeError(error) {
  if (!error) return "no error";
  return `${error.code ?? "?"}: ${error.message ?? String(error)}`;
}

async function expectOk(client, text, values, label) {
  const { ok, result, error } = await attempt(client, text, values);
  if (ok) {
    pass(label);
    return result;
  }
  fail(label, describeError(error));
  return null;
}

async function expectError(client, text, values, code, label) {
  const { ok, error } = await attempt(client, text, values);
  if (!ok && error?.code === code) {
    pass(label);
    return error;
  }
  if (!ok) {
    fail(label, `expected SQLSTATE ${code}, got ${describeError(error)}`);
  } else {
    fail(label, `expected SQLSTATE ${code}, but the query succeeded`);
  }
  return null;
}

/** RLS/column/table denials are SQLSTATE 42501. */
const expectDenied = (ctx, text, values, label) =>
  expectError(ctx, text, values, "42501", label);

async function expectRows(client, text, values, count, label) {
  const result = await expectOk(client, text, values, label);
  if (!result) return null;
  if (result.rowCount === count) return result;
  fail(
    `${label} (row count)`,
    `expected ${count} rows, got ${result.rowCount}: ${JSON.stringify(result.rows).slice(0, 300)}`
  );
  return null;
}

// ── Connection helpers ─────────────────────────────────────────────────

async function connect(config) {
  const client = new Client(config);
  await client.connect();
  return client;
}

/** A session bound to a Supabase-style role (JWT subject bound later). */
async function connectAsRole(config, role) {
  const client = await connect(config);
  await client.query(`set role ${role}`);
  await client.query("select set_config('request.jwt.claim.sub', '', false)");
  return client;
}

/** Bind a session's JWT subject (mirrors PostgREST per-request claims). */
async function bindSubject(client, subject) {
  await client.query("select set_config('request.jwt.claim.sub', $1, false)", [
    subject,
  ]);
}

async function applySql(client, filePath) {
  await client.query(readFileSync(filePath, "utf8"));
}

// ── The suite ──────────────────────────────────────────────────────────

async function runSuite(ctx) {
  const admin = ctx.admin;
  const userA = crypto.randomUUID();
  const userB = crypto.randomUUID();
  const stranger = crypto.randomUUID();

  // Bind JWT subjects now that identities are known.
  await bindSubject(ctx.asA, userA);
  await bindSubject(ctx.asB, userB);

  // ── A. Schema shape ────────────────────────────────────────────────
  section("A. Schema and RLS enablement");

  for (const table of [
    "user_profiles",
    "user_preferences",
    "user_onboarding",
    "user_subscriptions",
    "user_roles",
    "user_activity_log",
  ]) {
    const res = await expectOk(
      admin,
      `select relrowsecurity from pg_class
         join pg_namespace on pg_namespace.oid = pg_class.relnamespace
        where nspname = 'public' and relname = $1`,
      [table],
      `table exists: ${table}`
    );
    if (res && res.rows[0]?.relrowsecurity !== true) {
      fail(`RLS enabled on ${table}`, "relrowsecurity is false");
    } else if (res) {
      pass(`RLS enabled on ${table}`);
    }
  }

  const enums = await expectOk(
    admin,
    `select typname, string_agg(enumlabel, ',' order by enumsortorder) as labels
       from pg_enum join pg_type on pg_type.oid = pg_enum.enumtypid
      where typname in
        ('user_account_status','user_role','user_theme','subscription_status','billing_interval')
      group by typname`,
    [],
    "enumerated types exist"
  );
  if (enums) {
    const byName = Object.fromEntries(enums.rows.map((r) => [r.typname, r.labels]));
    const expected = {
      user_account_status: "active,suspended,deletion_requested,closed",
      user_role: "user,admin,support_agent",
      user_theme: "system,light,dark",
      subscription_status: "trialing,active,past_due,paused,cancelled,expired",
      billing_interval: "monthly,yearly",
    };
    for (const [name, labels] of Object.entries(expected)) {
      if (JSON.stringify(byName[name]) === JSON.stringify(labels)) {
        pass(`enum ${name} values match`);
      } else {
        fail(`enum ${name} values match`, `got ${JSON.stringify(byName[name])}`);
      }
    }
  }

  // ── B. Account provisioning trigger ───────────────────────────────
  section("B. New-account provisioning trigger");

  await expectOk(
    admin,
    `insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data)
     values ($1, 'alice@example.com', now(), '{"display_name":"Alice Example"}'::jsonb)`,
    [userA],
    "auth user A created"
  );
  await expectOk(
    admin,
    `insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data)
     values ($1, 'bob@example.com', null, '{}'::jsonb)`,
    [userB],
    "auth user B created"
  );

  const profile = await expectRows(
    admin,
    `select display_name, timezone, preferred_language, account_status, onboarding_completed
       from public.user_profiles where id = $1`,
    [userA],
    1,
    "profile auto-created for user A"
  );
  if (profile) {
    const p = profile.rows[0];
    if (p.display_name === "Alice Example") pass("display_name taken from signup metadata");
    else fail("display_name taken from signup metadata", `got ${p.display_name}`);
    if (p.account_status === "active") pass("default account_status is active");
    else fail("default account_status is active", `got ${p.account_status}`);
    if (p.onboarding_completed === false) pass("onboarding_completed defaults false");
    else fail("onboarding_completed defaults false", `got ${p.onboarding_completed}`);
  }

  await expectRows(
    admin,
    `select 1 from public.user_preferences where user_id = $1`,
    [userA],
    1,
    "preferences auto-created for user A"
  );
  const rolesA = await expectRows(
    admin,
    `select role from public.user_roles where user_id = $1`,
    [userA],
    1,
    "exactly one role provisioned for user A"
  );
  if (rolesA && rolesA.rows[0]?.role === "user") {
    pass("provisioned role is 'user'");
  } else if (rolesA) {
    fail("provisioned role is 'user'", `got ${rolesA.rows[0]?.role}`);
  }
  await expectRows(
    admin,
    `select 1 from public.user_activity_log where user_id = $1 and event_type = 'account_created'`,
    [userA],
    1,
    "account_created activity logged"
  );

  // Username uniqueness + format.
  await expectOk(
    admin,
    `update public.user_profiles set username = 'alice' where id = $1`,
    [userA],
    "username assigned to A"
  );
  await expectError(
    admin,
    `update public.user_profiles set username = 'alice' where id = $1`,
    [userB],
    "23505",
    "duplicate username rejected (unique index)"
  );
  await expectError(
    admin,
    `update public.user_profiles set username = 'Bob The 99!' where id = $1`,
    [userB],
    "23514",
    "invalid username format rejected (check constraint)"
  );

  // ── C. Profile ownership and column grants ────────────────────────
  section("C. user_profiles — ownership and column-level grants");

  await expectRows(
    ctx.asA,
    `select id, display_name from public.user_profiles`,
    [],
    1,
    "A sees exactly their own profile (RLS filter)"
  );

  await expectOk(
    ctx.asA,
    `update public.user_profiles
        set display_name = 'Alice A.', timezone = 'Africa/Johannesburg'
      where id = $1`,
    [userA],
    "A updates own display_name and timezone"
  );

  const touched = await expectRows(
    admin,
    `select updated_at > created_at as changed from public.user_profiles where id = $1`,
    [userA],
    1,
    "read updated_at after edit"
  );
  if (touched && touched.rows[0]?.changed !== true) {
    fail("updated_at maintained by trigger", "updated_at <= created_at after edit");
  } else if (touched) {
    pass("updated_at maintained by trigger");
  }

  await expectDenied(
    ctx.asA,
    `update public.user_profiles set account_status = 'suspended' where id = $1`,
    [userA],
    "A cannot change own account_status (column grant)"
  );
  await expectDenied(
    ctx.asA,
    `update public.user_profiles set onboarding_completed = true where id = $1`,
    [userA],
    "A cannot flip onboarding_completed (column grant)"
  );
  await expectDenied(
    ctx.asA,
    `update public.user_profiles set created_at = '1999-01-01' where id = $1`,
    [userA],
    "A cannot rewrite created_at (column grant)"
  );

  await expectDenied(
    ctx.asA,
    `insert into public.user_profiles (id, display_name) values ($1, 'Impostor')`,
    [userB],
    "A cannot create a profile for B (RLS with check)"
  );
  await expectRows(
    ctx.asA,
    `update public.user_profiles set display_name = 'Hacked' where id = $1`,
    [userB],
    0,
    "A's update on B's profile touches zero rows"
  );
  await expectDenied(
    ctx.asAnon,
    `select * from public.user_profiles`,
    [],
    "anon cannot read profiles at all (privilege revoked)"
  );

  // ── D. Preferences ─────────────────────────────────────────────────
  section("D. user_preferences — owner-scoped CRUD");

  await expectRows(
    ctx.asA,
    `select theme from public.user_preferences where user_id = $1`,
    [userA],
    1,
    "A reads own preferences"
  );
  await expectOk(
    ctx.asA,
    `update public.user_preferences
        set theme = 'dark', weekly_review_day = 0, reduced_motion = true,
            reminder_settings = '{"enabled": true}'::jsonb,
            accessibility_preferences = '{"high_contrast": true}'::jsonb
      where user_id = $1`,
    [userA],
    "A updates own preferences"
  );
  await expectRows(
    ctx.asA,
    `update public.user_preferences set theme = 'dark' where user_id = $1`,
    [userB],
    0,
    "A's update on B's preferences touches zero rows"
  );
  await expectDenied(
    ctx.asA,
    `insert into public.user_preferences (user_id) values ($1)`,
    [userB],
    "A cannot create preferences for B (RLS with check)"
  );
  await expectDenied(
    ctx.asAnon,
    `select * from public.user_preferences`,
    [],
    "anon cannot read preferences"
  );

  // ── E. Subscriptions are read-only for users ───────────────────────
  section("E. user_subscriptions — entitlement writes are server-only");

  await expectOk(
    ctx.asService,
    `insert into public.user_subscriptions (user_id, plan_id, status, provider, provider_reference)
     values ($1, 'free', 'active', null, null)`,
    [userA],
    "service role provisions a subscription for A"
  );
  await expectError(
    ctx.asService,
    `insert into public.user_subscriptions (user_id, plan_id, status, provider, provider_reference)
     values ($1, 'free', 'active', null, null)`,
    [userA],
    "23505",
    "second live subscription for same user rejected (partial unique index)"
  );
  await expectRows(
    ctx.asA,
    `select plan_id, status from public.user_subscriptions`,
    [],
    1,
    "A reads own subscription (and only own)"
  );
  await expectDenied(
    ctx.asA,
    `insert into public.user_subscriptions (user_id, plan_id, status) values ($1, 'pro', 'active')`,
    [userA],
    "A cannot insert a subscription (no grant)"
  );
  await expectDenied(
    ctx.asA,
    `update public.user_subscriptions set plan_id = 'pro' where user_id = $1`,
    [userA],
    "A cannot upgrade own plan (no grant)"
  );
  await expectDenied(
    ctx.asA,
    `delete from public.user_subscriptions where user_id = $1`,
    [userA],
    "A cannot delete own subscription (no grant)"
  );

  // ── F. Roles are locked against self-assignment ────────────────────
  section("F. user_roles — privilege escalation is structurally impossible");

  await expectRows(
    ctx.asA,
    `select role from public.user_roles`,
    [],
    1,
    "A reads own role"
  );
  await expectDenied(
    ctx.asA,
    `insert into public.user_roles (user_id, role) values ($1, 'admin')`,
    [userA],
    "A cannot grant self admin (no grant)"
  );
  await expectDenied(
    ctx.asA,
    `insert into public.user_roles (user_id, role) values ($1, 'support_agent')`,
    [userA],
    "A cannot grant self support_agent (no grant)"
  );
  await expectDenied(
    ctx.asA,
    `update public.user_roles set role = 'admin' where user_id = $1`,
    [userA],
    "A cannot update own role (no grant)"
  );
  await expectDenied(
    ctx.asA,
    `delete from public.user_roles where user_id = $1`,
    [userA],
    "A cannot delete own role (no grant)"
  );
  await expectRows(
    ctx.asB,
    `select role from public.user_roles where user_id = $1`,
    [userA],
    0,
    "B sees none of A's roles"
  );

  // ── G. Activity log is append-only via definer function ────────────
  section("G. user_activity_log — append-only, identity from JWT");

  await expectOk(
    ctx.asA,
    `select public.log_user_activity('login', '{"ip_hint":"test"}'::jsonb)`,
    [],
    "A logs own login via function"
  );
  await expectOk(
    ctx.asA,
    `select public.log_user_activity('profile_updated')`,
    [],
    "A logs profile_updated without metadata"
  );
  await expectRows(
    admin,
    `select event_type from public.user_activity_log
      where user_id = $1 and event_type in ('login','profile_updated')`,
    [userA],
    2,
    "function-written events stored with correct owner"
  );
  await expectDenied(
    ctx.asA,
    `insert into public.user_activity_log (user_id, event_type) values ($1, 'login')`,
    [userA],
    "A cannot INSERT directly (forgery blocked)"
  );
  await expectDenied(
    ctx.asA,
    `update public.user_activity_log set event_type = 'logout' where user_id = $1`,
    [userA],
    "A cannot UPDATE history (append-only)"
  );
  await expectDenied(
    ctx.asA,
    `delete from public.user_activity_log where user_id = $1`,
    [userA],
    "A cannot DELETE history (append-only)"
  );
  await expectError(
    ctx.asA,
    `select public.log_user_activity('made_up_event')`,
    [],
    "23514",
    "unknown event types rejected by check constraint"
  );
  await expectError(
    ctx.asA,
    `select public.log_user_activity('login', '[1,2]'::jsonb)`,
    [],
    "22023",
    "non-object metadata rejected"
  );
  await expectDenied(
    ctx.asAnon,
    `select public.log_user_activity('login')`,
    [],
    "anon cannot call log_user_activity"
  );
  await expectRows(
    ctx.asB,
    `select event_type from public.user_activity_log where user_id = $1`,
    [userA],
    0,
    "B cannot read A's activity log"
  );

  // ── H. Foreign keys and deliberate deletion ────────────────────────
  section("H. Foreign keys and cascading account deletion");

  await expectError(
    admin,
    `insert into public.user_profiles (id, display_name) values ($1, 'Ghost')`,
    [stranger],
    "23503",
    "profile without an auth user rejected (FK)"
  );
  await expectError(
    admin,
    `insert into public.user_preferences (user_id) values ($1)`,
    [stranger],
    "23503",
    "preferences without a profile rejected (FK)"
  );

  const before = await expectRows(
    admin,
    `select 1 from public.user_profiles where id = $1`,
    [userB],
    1,
    "B's profile exists before deletion"
  );
  if (before) {
    await expectOk(
      admin,
      `delete from auth.users where id = $1`,
      [userB],
      "auth user B deleted"
    );
    for (const [table, column] of [
      ["user_profiles", "id"],
      ["user_preferences", "user_id"],
      ["user_roles", "user_id"],
      ["user_activity_log", "user_id"],
    ]) {
      await expectRows(
        admin,
        `select 1 from public.${table} where ${column} = $1`,
        [userB],
        0,
        `${table} rows cascade-deleted with account`
      );
    }
  }

  // ── I. Storage policies ────────────────────────────────────────────
  section("I. Storage — owner-scoped private buckets");

  const buckets = await expectRows(
    admin,
    `select id, public, file_size_limit, allowed_mime_types
       from storage.buckets where id in ('avatars','evidence') order by id`,
    [],
    2,
    "both private buckets exist"
  );
  if (buckets) {
    for (const row of buckets.rows) {
      if (row.public === false) pass(`bucket ${row.id} is private`);
      else fail(`bucket ${row.id} is private`, `public = ${row.public}`);
    }
  }

  // Object names are relative to the bucket: bucket 'avatars' + name
  // '<uid>/avatar-1.png'. The first folder segment must be the uid.
  await expectOk(
    ctx.asA,
    `insert into storage.objects (bucket_id, name, owner, owner_id)
     values ('avatars', $1, $2, $2)`,
    [`${userA}/avatar-1.png`, userA],
    "A stores an avatar in own folder"
  );
  await expectDenied(
    ctx.asA,
    `insert into storage.objects (bucket_id, name, owner, owner_id)
     values ('avatars', $1, $2, $2)`,
    [`${userB}/stolen.png`, userA],
    "A cannot write into B's avatar folder"
  );
  await expectRows(
    ctx.asA,
    `select name from storage.objects where bucket_id = 'avatars'`,
    [],
    1,
    "A sees only own avatar objects"
  );
  await expectRows(
    ctx.asA,
    `delete from storage.objects where bucket_id = 'avatars' and name = $1`,
    [`${userB}/x.png`],
    0,
    "A cannot delete B's avatar (zero rows)"
  );
  await expectOk(
    ctx.asA,
    `insert into storage.objects (bucket_id, name, owner, owner_id)
     values ('evidence', $1, $2, $2)`,
    [`${userA}/scene-1/receipt.pdf`, userA],
    "A stores evidence in own folder"
  );
  await expectDenied(
    ctx.asA,
    `insert into storage.objects (bucket_id, name, owner, owner_id)
     values ('evidence', $1, $2, $2)`,
    [`${userB}/scene-1/receipt.pdf`, userA],
    "A cannot write into B's evidence folder"
  );
  await expectRows(
    ctx.asAnon,
    `select * from storage.objects where bucket_id = 'evidence'`,
    [],
    0,
    "anon sees zero evidence objects (RLS filters all rows)"
  );

  // ── J. Session identity is not spoofable from the client ───────────
  section("J. Claim identity comes from the session, not parameters");

  await expectOk(
    ctx.asA,
    `select public.log_user_activity('account_settings_changed')`,
    [],
    "log written from A's session"
  );
  const stamped = await expectRows(
    admin,
    `select 1 from public.user_activity_log
      where event_type = 'account_settings_changed' and user_id = $1`,
    [userA],
    1,
    "activity stamped with session identity (A)"
  );
  if (stamped) {
    const others = await expectRows(
      admin,
      `select 1 from public.user_activity_log
        where event_type = 'account_settings_changed' and user_id <> $1`,
      [userA],
      0,
      "no activity rows attributed to other users"
    );
    if (others) pass("no cross-user attribution in activity log");
  }

  // ── K. user_onboarding (Stage 05) ──────────────────────────────
  section(
    "K. user_onboarding — wizard state is self-owned and completion is server-only"
  );

  // Fresh companion account for cross-user denial checks (userB was
  // cascade-deleted in section H).
  const onboardingPeer = crypto.randomUUID();
  await expectOk(
    admin,
    `insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data)
     values ($1, 'peer@example.com', now(), '{}'::jsonb)`,
    [onboardingPeer],
    "auth peer user created"
  );

  await expectDenied(
    ctx.asAnon,
    `select * from public.user_onboarding`,
    [],
    "anon cannot read onboarding rows"
  );

  await expectOk(
    ctx.asA,
    `insert into public.user_onboarding (user_id, current_step, life_categories)
     values ($1, 3, array['money_finance']::text[])`,
    [userA],
    "A inserts an onboarding row for their own step"
  );

  // Stage 08 widened the wizard to eight steps: 8 is valid, 9 is not.
  await expectOk(
    admin,
    `update public.user_onboarding set current_step = 8 where user_id = $1`,
    [userA],
    "current_step 8 accepted (Stage 08 eight-step wizard)"
  );
  await expectError(
    admin,
    `update public.user_onboarding set current_step = 9 where user_id = $1`,
    [userA],
    "23514",
    "current_step beyond 8 rejected"
  );
  await expectError(
    admin,
    `update public.user_onboarding set occupation_status = 'astronaut' where user_id = $1`,
    [userA],
    "23514",
    "unknown occupation value rejected"
  );
  await expectError(
    admin,
    `update public.user_onboarding set life_categories = array['crypto_wins']::text[] where user_id = $1`,
    [userA],
    "23514",
    "unknown life category rejected"
  );
  await expectError(
    admin,
    `update public.user_onboarding set joining_notes = repeat('x', 501) where user_id = $1`,
    [userA],
    "23514",
    "over-long joining note rejected"
  );

  // Stage 08 first-focus columns: optional, with upstream-mirrored limits.
  await expectOk(
    admin,
    `update public.user_onboarding
       set first_focus_title = 'Run a 10k', first_focus_outcome = 'Cross a finish line'
     where user_id = $1`,
    [userA],
    "first focus answers saved (Stage 08)"
  );
  await expectError(
    admin,
    `update public.user_onboarding set first_focus_title = repeat('x', 161) where user_id = $1`,
    [userA],
    "23514",
    "over-long first focus title rejected"
  );
  await expectError(
    admin,
    `update public.user_onboarding set first_focus_outcome = repeat('x', 2001) where user_id = $1`,
    [userA],
    "23514",
    "over-long first focus outcome rejected"
  );
  await expectOk(
    ctx.asA,
    `update public.user_onboarding set first_focus_title = ' cleared ' where user_id = $1`,
    [userA],
    "owner can write the new first-focus columns (column grant)"
  );

  await expectError(
    ctx.asA,
    `insert into public.user_onboarding (user_id) values ($1)`,
    [onboardingPeer],
    "42501",
    "A cannot insert an onboarding row for B (policy)"
  );
  await expectRows(
    ctx.asA,
    `select 1 from public.user_onboarding where user_id = $1`,
    [onboardingPeer],
    0,
    "A cannot read B's onboarding row"
  );
  await expectRows(
    ctx.asA,
    `update public.user_onboarding set current_step = 7 where user_id = $1`,
    [onboardingPeer],
    0,
    "A cannot update B's onboarding row (RLS filters)"
  );

  // The peer, writing as itself, saves its own row.
  await bindSubject(ctx.asB, onboardingPeer);
  await expectOk(
    ctx.asB,
    `insert into public.user_onboarding (user_id, current_step) values ($1, 2)`,
    [onboardingPeer],
    "peer inserts its own onboarding row"
  );

  await expectDenied(
    ctx.asA,
    `update public.user_onboarding set completed_at = now() where user_id = $1`,
    [userA],
    "client cannot set completed_at (column grant)"
  );

  await expectDenied(
    ctx.asAnon,
    `select public.complete_user_onboarding()`,
    [],
    "anon cannot call the completion RPC"
  );
  await expectOk(
    ctx.asA,
    `select public.complete_user_onboarding()`,
    [],
    "A completes onboarding via the RPC"
  );

  const completedRow = await expectRows(
    admin,
    `select completed_at,
            (select onboarding_completed from public.user_profiles where id = $1) as profile_flag
       from public.user_onboarding where user_id = $1`,
    [userA],
    1,
    "completion recorded on the onboarding row"
  );
  if (completedRow) {
    const row = completedRow.rows[0];
    if (row.profile_flag === true) {
      pass("user_profiles.onboarding_completed flipped to true");
    } else {
      fail(
        "user_profiles.onboarding_completed flipped to true",
        `profile_flag = ${JSON.stringify(row.profile_flag)}`
      );
    }

    await expectOk(
      ctx.asA,
      `select public.complete_user_onboarding()`,
      [],
      "repeated completion submission succeeds"
    );
    const again = await expectRows(
      admin,
      `select completed_at from public.user_onboarding where user_id = $1`,
      [userA],
      1,
      "completion readable after repeat"
    );
    if (again) {
      const firstIso = new Date(row.completed_at).toISOString();
      const secondIso = new Date(again.rows[0].completed_at).toISOString();
      if (firstIso === secondIso) {
        pass("completion timestamp is stable across repeats (idempotent)");
      } else {
        fail(
          "completion timestamp is stable across repeats (idempotent)",
          `first ${firstIso} then ${secondIso}`
        );
      }
    }
  }

  await expectOk(
    admin,
    `delete from auth.users where id = $1`,
    [onboardingPeer],
    "peer account deleted"
  );
  await expectRows(
    admin,
    `select 1 from public.user_onboarding where user_id = $1`,
    [onboardingPeer],
    0,
    "onboarding row cascade-deleted with account"
  );

  // ── L. Season engine (Stage 07) ────────────────────────────────
  section(
    "L. Season engine — seasons/milestones/activities are self-owned; lifecycle & history rules hold"
  );

  let seasonIdA = null;
  let milestoneIdA = null;
  let activityIdA = null;
  let selectionIdA = null;

  await expectDenied(
    ctx.asAnon,
    `select * from public.seasons`,
    [],
    "anon cannot read seasons"
  );

  const createdSeason = await expectOk(
    ctx.asA,
    `insert into public.seasons (user_id, title, description, outcome, category, start_date, status)
     values ($1, 'Get my driving licence', 'Independence', 'Full licence in hand', 'life_events', current_date, 'active')
     returning id`,
    [userA],
    "A creates their own Season"
  );
  if (createdSeason) {
    seasonIdA = createdSeason.rows[0].id;
    pass("Season id assigned by the database");
  }

  await expectError(
    ctx.asA,
    `insert into public.seasons (user_id, title, category, start_date, target_date)
     values ($1, 'Backwards', 'life_events', current_date, current_date - 1)`,
    [userA],
    "23514",
    "target date before start date rejected"
  );
  await expectError(
    ctx.asA,
    `insert into public.seasons (user_id, title, category, start_date)
     values ($1, 'Custom unnamed', 'custom', current_date)`,
    [userA],
    "23514",
    "custom category without a name rejected"
  );
  await expectError(
    ctx.asA,
    `insert into public.seasons (user_id, title, category, start_date, status)
     values ($1, 'Bad status', 'custom', current_date, 'exploded')`,
    [userA],
    "22P02",
    "unknown lifecycle status rejected"
  );

  await expectError(
    ctx.asB,
    `insert into public.seasons (user_id, title, category, start_date) values ($1, 'Hijack', 'custom', current_date)`,
    [userA],
    "42501",
    "B cannot insert a Season owned by A (policy)"
  );
  await expectRows(
    ctx.asB,
    `select 1 from public.seasons where id = $1`,
    [seasonIdA],
    0,
    "B cannot read A's Season"
  );

  const createdMilestone = await expectOk(
    ctx.asA,
    `insert into public.season_milestones (season_id, user_id, title, position)
     values ($1, $2, 'Pass the theory test', 0) returning id`,
    [seasonIdA, userA],
    "A adds a milestone to their own Season"
  );
  if (createdMilestone) {
    milestoneIdA = createdMilestone.rows[0].id;
    pass("milestone id assigned by the database");
  }
  await expectError(
    ctx.asA,
    `insert into public.season_milestones (season_id, user_id, title) values ($1, $2, 'Foreign')`,
    [crypto.randomUUID(), userA],
    "23503",
    "milestone for a foreign Season rejected (FK precedes policy)"
  );

  const createdActivity = await expectOk(
    ctx.asA,
    `insert into public.season_activities (season_id, milestone_id, user_id, title, due_date)
     values ($1, $2, $3, 'Book a theory test slot', current_date + 5) returning id`,
    [seasonIdA, milestoneIdA, userA],
    "A adds an activity to their own Season"
  );
  if (createdActivity) {
    activityIdA = createdActivity.rows[0].id;
    pass("activity id assigned by the database");
  }
  await expectError(
    ctx.asA,
    `insert into public.season_activities (season_id, user_id, title, estimated_minutes)
     values ($1, $2, 'Too long', 601)`,
    [seasonIdA, userA],
    "23514",
    "estimated minutes above 600 rejected"
  );

  // Honest outcomes: append-only for clients.
  await expectOk(
    ctx.asA,
    `insert into public.activity_outcomes (activity_id, user_id, outcome, note)
     values ($1, $2, 'couldnt', 'No test slots this week')`,
    [activityIdA, userA],
    "A records an honest 'couldn't' outcome"
  );
  await expectError(
    ctx.asA,
    `insert into public.activity_outcomes (activity_id, user_id, outcome, achieved)
     values ($1, $2, 'partial', null)`,
    [activityIdA, userA],
    "23514",
    "partial progress without any content rejected"
  );
  await expectDenied(
    ctx.asA,
    `update public.activity_outcomes set note = 'rewritten' where activity_id = $1`,
    [activityIdA],
    "outcomes are append-only: no client update grant"
  );
  await expectDenied(
    ctx.asA,
    `delete from public.activity_outcomes where activity_id = $1`,
    [activityIdA],
    "outcomes are append-only: no client delete grant"
  );

  // Waiting Room: one ACTIVE waiting record per activity.
  await expectOk(
    ctx.asA,
    `insert into public.activity_waiting_on (activity_id, user_id, reason, involved, expected_follow_up)
     values ($1, $2, 'Waiting for a test slot confirmation', 'City Driving School', current_date + 10)`,
    [activityIdA, userA],
    "A moves the activity to the Waiting Room"
  );
  await expectError(
    ctx.asA,
    `insert into public.activity_waiting_on (activity_id, user_id, reason)
     values ($1, $2, 'Duplicate waiting record')`,
    [activityIdA, userA],
    "23505",
    "a second ACTIVE waiting record for the same activity rejected"
  );

  // Timeline of Proof: append-only, private.
  await expectOk(
    ctx.asA,
    `insert into public.timeline_events (user_id, season_id, event_type, metadata)
     values ($1, $2, 'season_created', jsonb_build_object('season_title', 'Get my driving licence'))`,
    [userA, seasonIdA],
    "A appends a timeline event for their own Season"
  );
  await expectError(
    ctx.asA,
    `insert into public.timeline_events (user_id, event_type) values ($1, 'fabricated_event')`,
    [userA],
    "23514",
    "unknown timeline event type rejected"
  );
  await expectDenied(
    ctx.asA,
    `update public.timeline_events set event_type = 'activity_completed' where user_id = $1`,
    [userA],
    "timeline is append-only: no client update grant"
  );
  await expectRows(
    ctx.asB,
    `select 1 from public.timeline_events where user_id = $1`,
    [userA],
    0,
    "B cannot read A's timeline"
  );

  // Season changes: append-only history.
  await expectOk(
    ctx.asA,
    `insert into public.season_changes (season_id, user_id, kind, summary)
     values ($1, $2, 'plot_twist', 'Income changed — slowing down for now')`,
    [seasonIdA, userA],
    "A records a Plot Twist"
  );
  await expectDenied(
    ctx.asA,
    `update public.season_changes set summary = 'edited' where season_id = $1`,
    [seasonIdA],
    "season_changes are append-only: no client update grant"
  );

  // Scenes & Episodes: owner-scoped, one per day / per week.
  await expectOk(
    ctx.asA,
    `insert into public.daily_scenes (user_id, focus, reflection)
     values ($1, 'Keep moving on the licence', 'Tired but did it')`,
    [userA],
    "A saves their daily Scene"
  );
  await expectError(
    ctx.asA,
    `insert into public.daily_scenes (user_id) values ($1)`,
    [userA],
    "23505",
    "a second Scene for the same day rejected (unique)"
  );
  await expectOk(
    ctx.asA,
    `insert into public.weekly_reviews (user_id, week_start, learned, focus_next)
     values ($1, date_trunc('week', current_date)::date, 'Slow is fine', 'Book the test')`,
    [userA],
    "A saves their Weekly Episode Review"
  );
  await expectError(
    ctx.asA,
    `insert into public.weekly_reviews (user_id, week_start) values ($1, date_trunc('week', current_date)::date)`,
    [userA],
    "23505",
    "a second review for the same week rejected (unique)"
  );

  // History preservation on milestone deletion.
  await expectOk(
    ctx.asA,
    `delete from public.season_milestones where id = $1`,
    [milestoneIdA],
    "A deletes their milestone"
  );
  const survived = await expectRows(
    admin,
    `select title, status from public.season_activities where id = $1`,
    [activityIdA],
    1,
    "the activity SURVIVES milestone deletion (history preserved)"
  );
  if (survived) {
    if (survived.rows[0].title === "Book a theory test slot") {
      pass("activity record intact after milestone deletion");
    } else {
      fail("activity record intact after milestone deletion", JSON.stringify(survived.rows[0]));
    }
  }
  const outcomeSurvived = await expectRows(
    admin,
    `select 1 from public.activity_outcomes where activity_id = $1`,
    [activityIdA],
    1,
    "recorded outcome survives milestone deletion"
  );
  if (outcomeSurvived) pass("outcome history intact after milestone deletion");

  // Lifecycle transitions are service-side, but the DB never auto-mutates:
  // a Season past its target date keeps its status.
  await expectOk(
    admin,
    `update public.seasons
        set start_date = current_date - 120, target_date = current_date - 30
      where id = $1`,
    [seasonIdA],
    "Season dates moved into the past (simulating time having passed)"
  );
  const statusAfter = await expectRows(
    admin,
    `select status from public.seasons where id = $1`,
    [seasonIdA],
    1,
    "status readable after target-date change"
  );
  if (statusAfter) {
    if (statusAfter.rows[0].status === "active") {
      pass("a Season past its target date is NOT auto-failed or auto-paused");
    } else {
      fail(
        "a Season past its target date is NOT auto-failed or auto-paused",
        `status = ${JSON.stringify(statusAfter.rows[0].status)}`
      );
    }
  }

  // ── M. Stage 06→07 handoff (Stage 07) ──────────────────────────
  section(
    "M. Template selection handoff — conversion is RPC-only, dedupe is unique"
  );

  await expectOk(
    ctx.asA,
    `insert into public.user_template_selections (user_id, template_id, template_name_snapshot, plan_name, milestones, activities)
     values ($1, 'obtain-my-driving-licence', 'Obtain My Driving Licence', 'Licence by spring', array['book_lessons'], array['find_school'])
     returning id`,
    [userA],
    "A saves a personalised template selection"
  ).then((result) => {
    if (result) selectionIdA = result.rows[0].id;
  });

  await expectDenied(
    ctx.asA,
    `update public.user_template_selections set status = 'converted' where id = $1`,
    [selectionIdA],
    "client cannot write the selection status (column grant)"
  );

  await expectDenied(
    ctx.asAnon,
    `select public.mark_template_selection_converted($1)`,
    [selectionIdA],
    "anon cannot call the conversion RPC"
  );

  // An authenticated session with NO JWT subject must be refused by the
  // function itself (identity comes from auth.uid(), never parameters).
  const unbound = await connectAsRole(ctx.connectionStringConfig ?? localBase, "authenticated");
  await expectError(
    unbound,
    `select public.mark_template_selection_converted($1)`,
    [selectionIdA],
    "42501",
    "the RPC refuses to run without a session identity (JWT required)"
  );
  await unbound.end();

  // Anonymous session still bound: run as A explicitly.
  await bindSubject(ctx.asB, userA);
  await expectOk(
    ctx.asB,
    `select public.mark_template_selection_converted($1)`,
    [selectionIdA],
    "the RPC converts the caller's own selection"
  );
  const convertedRow = await expectRows(
    admin,
    `select status from public.user_template_selections where id = $1`,
    [selectionIdA],
    1,
    "conversion readable"
  );
  if (convertedRow) {
    if (convertedRow.rows[0].status === "converted") {
      pass("selection status is now 'converted' (via RPC only)");
    } else {
      fail("selection status is now 'converted'", JSON.stringify(convertedRow.rows[0]));
    }
  }

  // The RPC can never convert somebody else's selection. (The `stranger`
  // constant has no auth user by design; ownership checks need a real one.)
  const strangerAuth = crypto.randomUUID();
  await expectOk(
    admin,
    `insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data)
     values ($1, 'stranger@example.com', now(), '{}'::jsonb)`,
    [strangerAuth],
    "stranger auth user created (for ownership checks)"
  );
  const foreignSelection = await expectOk(
    admin,
    `insert into public.user_template_selections (user_id, template_id, template_name_snapshot, plan_name)
     values ($1, 'exam-preparation', 'Exam Preparation', 'B''s copy') returning id`,
    [strangerAuth],
    "a stranger's selection created (admin)"
  );
  await expectOk(
    ctx.asB,
    `select public.mark_template_selection_converted($1)`,
    [foreignSelection ? foreignSelection.rows[0].id : crypto.randomUUID()],
    "RPC call against a foreign selection executes (no-op)"
  );
  const foreignStatus = foreignSelection
    ? await expectRows(
        admin,
        `select status from public.user_template_selections where id = $1`,
        [foreignSelection.rows[0].id],
        1,
        "foreign selection readable"
      )
    : null;
  if (foreignStatus) {
    if (foreignStatus.rows[0].status === "selected") {
      pass("the RPC never converts another user's selection (ownership enforced)");
    } else {
      fail(
        "the RPC never converts another user's selection (ownership enforced)",
        `status = ${JSON.stringify(foreignStatus.rows[0].status)}`
      );
    }
  }

  // Duplicate-submission guard: one Season per (user, submission key).
  const subKey = crypto.randomUUID();
  await expectOk(
    ctx.asA,
    `insert into public.seasons (user_id, title, category, start_date, submission_key)
     values ($1, 'Dedupe check', 'money_finance', current_date, $2)`,
    [userA, subKey],
    "first submission with a fresh key succeeds"
  );
  await expectError(
    ctx.asA,
    `insert into public.seasons (user_id, title, category, start_date, submission_key)
     values ($1, 'Dedupe retry', 'money_finance', current_date, $2)`,
    [userA, subKey],
    "23505",
    "a retry with the SAME submission key is rejected (partial unique index)"
  );
  // The unique index is PER USER: run the second insert through the
  // service role (RLS would correctly deny A writing for the stranger).
  await expectOk(
    admin,
    `insert into public.seasons (user_id, title, category, start_date, submission_key)
     values ($1, 'Other user same key', 'money_finance', current_date, $2)`,
    [strangerAuth, subKey],
    "the same key under a DIFFERENT user is fine (per-user dedupe)"
  );

  // ── N. Season activation (Stage 08) ─────────────────────────────
  section(
    "N. Season activation — create_season_with_content is atomic, idempotent and ownership-safe"
  );

  const stage08Selection = await expectOk(
    ctx.asA,
    `insert into public.user_template_selections (user_id, template_id, template_name_snapshot, plan_name, milestones, activities)
     values ($1, 'obtain-my-driving-licence', 'Obtain My Driving Licence', 'First-run selection', array['book_lessons'], array['find_school'])
     returning id`,
    [userA],
    "A saves a fresh selection for the activation RPC"
  ).then((result) => (result ? result.rows[0].id : null));

  const rpcKey = crypto.randomUUID();
  const rpcSeasonPayload = {
    title: "My first Season",
    description: "",
    outcome: "Keep moving",
    category: "personal_development",
    custom_category: "",
    start_date: "2026-01-05",
    target_date: "",
    submission_key: rpcKey,
    template_id: "obtain-my-driving-licence",
    template_selection_id: stage08Selection ?? "",
  };
  const rpcMilestones = [
    { title: "Book the lessons" },
    { title: "Pass the theory" },
  ];
  const rpcActivities = [
    { title: "Find a driving school", milestone: "Book the lessons" },
    { title: "Read the handbook", milestone: "" },
  ];

  const rpcSeasonId = await expectOk(
    ctx.asA,
    `select public.create_season_with_content($1::jsonb, $2::jsonb, $3::jsonb) as id`,
    [JSON.stringify(rpcSeasonPayload), JSON.stringify(rpcMilestones), JSON.stringify(rpcActivities)],
    "the RPC creates the Season with milestones and activities"
  ).then((result) => (result ? result.rows[0].id : null));

  if (rpcSeasonId) {
    const created = await expectRows(
      admin,
      `select status, user_id, template_selection_id, submission_key from public.seasons where id = $1`,
      [rpcSeasonId],
      1,
      "the activated Season is readable"
    );
    if (created) {
      const row = created.rows[0];
      if (row.status === "active") pass("the Season is created ACTIVE");
      else fail("the Season is created ACTIVE", `status = ${row.status}`);
      if (row.user_id === userA) pass("the Season belongs to the JWT caller");
      else fail("the Season belongs to the JWT caller", `user_id = ${row.user_id}`);
      if (row.template_selection_id === stage08Selection) pass("provenance links the selection");
      else fail("provenance links the selection", JSON.stringify(row));
    }

    await expectRows(
      admin,
      `select 1 from public.season_milestones where season_id = $1`,
      [rpcSeasonId],
      2,
      "both milestones were created in the same transaction"
    );
    const activityRows = await expectRows(
      admin,
      `select a.title, m.title as milestone from public.season_activities a
       left join public.season_milestones m on m.id = a.milestone_id
       where a.season_id = $1 order by a.position`,
      [rpcSeasonId],
      2,
      "both activities were created in the same transaction"
    );
    if (activityRows) {
      const linked = activityRows.rows.find((r) => r.title === "Find a driving school");
      const standalone = activityRows.rows.find((r) => r.title === "Read the handbook");
      if (linked && linked.milestone === "Book the lessons") {
        pass("activity attached to the matching milestone by title");
      } else {
        fail("activity attached to the matching milestone by title", JSON.stringify(activityRows.rows));
      }
      if (standalone && standalone.milestone === null) {
        pass("activity with no milestone reference stands alone");
      } else {
        fail("activity with no milestone reference stands alone", JSON.stringify(activityRows.rows));
      }
    }

    const flippedSelection = stage08Selection
      ? await expectRows(
          admin,
          `select status from public.user_template_selections where id = $1`,
          [stage08Selection],
          1,
          "selection readable after activation"
        )
      : null;
    if (flippedSelection && flippedSelection.rows[0].status === "converted") {
      pass("the selection flipped to 'converted' inside the same transaction");
    } else {
      fail("the selection flipped to 'converted'", JSON.stringify(flippedSelection?.rows[0]));
    }

    // Idempotency: a repeat submission with the SAME payload returns the
    // original Season and creates nothing new.
    const retryId = await expectOk(
      ctx.asA,
      `select public.create_season_with_content($1::jsonb, $2::jsonb, $3::jsonb) as id`,
      [JSON.stringify(rpcSeasonPayload), JSON.stringify(rpcMilestones), JSON.stringify(rpcActivities)],
      "a repeated submission returns the original Season"
    ).then((result) => (result ? result.rows[0].id : null));
    if (retryId) {
      if (retryId === rpcSeasonId) pass("retry resolves to the SAME Season id (no duplicate)");
      else fail("retry resolves to the SAME Season id", `got ${retryId}`);
    }
    await expectRows(
      admin,
      `select 1 from public.seasons where submission_key = $1`,
      [rpcKey],
      1,
      "exactly one Season exists for the repeated submission"
    );
    await expectRows(
      admin,
      `select 1 from public.season_milestones where season_id = $1`,
      [rpcSeasonId],
      2,
      "retry created no duplicate milestones"
    );
  }

  // Ownership: a foreign selection id is refused before anything is written.
  if (foreignSelection) {
    await expectError(
      ctx.asA,
      `select public.create_season_with_content($1::jsonb)`,
      [JSON.stringify({ ...rpcSeasonPayload, submission_key: crypto.randomUUID(), template_selection_id: foreignSelection.rows[0].id })],
      "P0002",
      "the RPC refuses a foreign selection (P0002)"
    );
  }

  // No JWT → refused by the function itself.
  const rpcUnbound = await connectAsRole(ctx.connectionStringConfig ?? localBase, "authenticated");
  await expectError(
    rpcUnbound,
    `select public.create_season_with_content($1::jsonb)`,
    [JSON.stringify(rpcSeasonPayload)],
    "42501",
    "activation RPC refuses to run without a session identity (JWT required)"
  );
  await rpcUnbound.end();

  // Atomicity: a payload that violates a migration-0005 constraint rolls
  // back EVERYTHING — no Season, no milestones, no selection conversion.
  const atomicKey = crypto.randomUUID();
  await expectError(
    ctx.asA,
    `select public.create_season_with_content($1::jsonb, $2::jsonb)`,
    [
      JSON.stringify({ ...rpcSeasonPayload, submission_key: atomicKey, template_selection_id: "" }),
      JSON.stringify([{ title: "x".repeat(201) }]),
    ],
    "23514",
    "a milestone over 200 characters fails the whole transaction"
  );
  await expectRows(
    admin,
    `select 1 from public.seasons where submission_key = $1`,
    [atomicKey],
    0,
    "the rolled-back attempt left NO Season row (atomic)"
  );
  await expectRows(
    admin,
    `select 1 from public.season_milestones where title = repeat('x', 201)`,
    [],
    0,
    "the rolled-back attempt left NO milestone row"
  );


  // The partial unique index makes one-Season-per-selection absolute.
  if (stage08Selection) {
    await expectError(
      admin,
      `insert into public.seasons (user_id, title, category, start_date, template_selection_id)
       values ($1, 'Second Season from same selection', 'personal_development', current_date, $2)`,
      [userA, stage08Selection],
      "23505",
      "a second Season from the same selection is rejected (unique index)"
    );
  }

  // Season deletion keeps the Timeline of Proof (season_id → NULL).
  await expectOk(
    ctx.asA,
    `delete from public.seasons where id = $1`,
    [seasonIdA],
    "A deletes their Season (confirmed flow upstream)"
  );
  const orphanEvents = await expectRows(
    admin,
    `select 1 from public.timeline_events where user_id = $1 and event_type = 'season_created'`,
    [userA],
    1,
    "the story SURVIVES Season deletion (season_id cleared)"
  );
  if (orphanEvents) pass("timeline event kept after Season deletion");

  await expectOk(
    admin,
    `delete from auth.users where id = $1`,
    [strangerAuth],
    "stranger account deleted (cascade cleans its rows)"
  );

  // ── Cleanup (matters in remote mode; local DB is dropped anyway) ───
  await attempt(admin, `delete from storage.objects where owner = any($1)`, [
    [userA, userB],
  ]);
  await attempt(admin, `delete from auth.users where id = $1`, [userA]);
}

// ── Orchestration ──────────────────────────────────────────────────────

async function main() {
  console.log(
    REMOTE
      ? "Remote mode — running against the DATABASE_URL Supabase project."
      : `Local mode — server: host=${localBase.host} port=${localBase.port} user=${localBase.user}`
  );

  let admin;
  let connectionStringConfig;

  if (REMOTE) {
    admin = await connect(process.env.DATABASE_URL);
    connectionStringConfig = process.env.DATABASE_URL;
  } else {
    admin = await connect(localBase);
    await admin.query(`drop database if exists ${TEST_DB} with (force)`);
    await admin.query(`create database ${TEST_DB}`);
    await admin.end();
    // All further statements — stub, migrations, suite — target the
    // throwaway database only.
    connectionStringConfig = { ...localBase, database: TEST_DB };
    admin = await connect(connectionStringConfig);
  }

  const isRealSupabase = (
    await admin.query(
      `select 1 from pg_roles where rolname = 'supabase_storage_admin'`
    )
  ).rowCount > 0;

  if (!REMOTE) {
    console.log("Applying Supabase environment stub…");
    await applySql(admin, join(here, "supabase-stub.sql"));
  } else if (!isRealSupabase) {
    console.log(
      "NOTE: target does not look like a Supabase project; assuming the auth/storage schemas exist."
    );
  }

  const migrations = readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();
  for (const file of migrations) {
    console.log(`Applying migration ${file}…`);
    await applySql(admin, join(migrationsDir, file));
  }

  const [asA, asB, asAnon, asService] = await Promise.all([
    connectAsRole(connectionStringConfig, "authenticated"),
    connectAsRole(connectionStringConfig, "authenticated"),
    connectAsRole(connectionStringConfig, "anon"),
    connectAsRole(connectionStringConfig, "service_role"),
  ]);

  const ctx = { admin, asA, asB, asAnon, asService, connectionStringConfig };

  try {
    await runSuite(ctx);
  } catch (error) {
    fail("suite crashed", error.message);
  } finally {
    for (const c of [asA, asB, asAnon, asService]) {
      try {
        await c.end();
      } catch {}
    }
    try {
      await admin.end();
    } catch {}
    if (!REMOTE) {
      try {
        const base = await connect(localBase);
        await base.query(`drop database if exists ${TEST_DB} with (force)`);
        await base.end();
        console.log("\nThrowaway test database dropped.");
      } catch (error) {
        console.error(`Cleanup warning: ${error.message}`);
      }
    }
  }

  console.log(`\n──────────────────────────────`);
  console.log(`Passed: ${passed}  Failed: ${failed}`);
  if (failed > 0) {
    console.error("\nFailures:");
    for (const f of failures) {
      console.error(`  ✗ ${f.label}`);
      if (f.detail) console.error(`      ${f.detail}`);
    }
    process.exit(1);
  }
  console.log("All database security assertions passed.");
}

main().catch((error) => {
  console.error(`Harness error: ${error.message}`);
  process.exit(2);
});
