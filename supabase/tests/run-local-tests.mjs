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

  await expectError(
    admin,
    `insert into public.user_onboarding (user_id, current_step) values ($1, 8)`,
    [userA],
    "23514",
    "current_step beyond 7 rejected"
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
    [userA, userA],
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
      if (again.rows[0].completed_at === row.completed_at) {
        pass("completion timestamp is stable across repeats (idempotent)");
      } else {
        fail(
          "completion timestamp is stable across repeats (idempotent)",
          `first ${row.completed_at} then ${again.rows[0].completed_at}`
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

  const ctx = { admin, asA, asB, asAnon, asService };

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
