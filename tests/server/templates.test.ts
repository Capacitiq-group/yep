import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  addFavourite,
  countTemplateSelections,
  listFavouriteSlugs,
  removeFavourite,
  saveTemplateSelection,
} from "@/server/templates/service";

/**
 * Template service tests (Stage 06). Supabase is mocked at the client
 * boundary (`@/lib/supabase/server`) so the service logic runs against
 * the REAL service code with its REAL validation — the same split as
 * the onboarding tests. Live database behaviour (RLS, constraints,
 * cascades) is asserted separately by the SQL harness in
 * `supabase/tests/run-local-tests.mjs`; this sandbox has no live
 * Supabase, so those sections are reported as not executed.
 */

type Row = Record<string, unknown>;

interface ClientOptions {
  /** Mutable rows by table. */
  tables: Record<string, Row[]>;
  /** Failure injected for the operation, keyed by "op:table". */
  failures?: Record<string, string>;
  /** Capture of every write for assertion. */
  writes?: Array<{ table: string; op: string; payload: unknown }>;
}

/**
 * Chainable supabase-js stub. Every method returns the builder (except
 * the terminal promises), so the real service call shapes run
 * unmodified:
 *   from(t).select(c).eq(k, v)              → await → {data, count}
 *   from(t).select(c, {count, head}).eq(…)  → await → {count}
 *   from(t).select(c).eq(k, v).maybeSingle()
 *   from(t).upsert(row) / insert(row).select(c).single()
 *   from(t).delete().eq(a, 1).eq(b, 2)
 */
function buildFakeClient({ tables, failures = {}, writes = [] }: ClientOptions) {
  function makeBuilder(table: string) {
    let op = "select";
    let payload: Row | null = null;
    let selectOptions: { count?: string; head?: boolean } = {};
    let wantSingle: "single" | "maybeSingle" | null = null;
    const filters: Array<[string, unknown]> = [];

    const builder = {
      select(_columns?: unknown, options?: { count?: string; head?: boolean }) {
        selectOptions = options ?? {};
        return builder;
      },
      eq(column: string, value: unknown) {
        filters.push([column, value]);
        return builder;
      },
      upsert(row: Row) {
        op = "upsert";
        payload = row;
        return builder;
      },
      insert(row: Row) {
        op = "insert";
        payload = row;
        return builder;
      },
      delete() {
        op = "delete";
        return builder;
      },
      async maybeSingle() {
        wantSingle = "maybeSingle";
        return run();
      },
      async single() {
        wantSingle = "single";
        return run();
      },
      then(
        resolve: (value: unknown) => void,
        reject: (reason?: unknown) => void
      ) {
        return run().then(resolve, reject);
      },
    };

    async function run(): Promise<{
      data: Row | Row[] | null;
      error: { message: string } | null;
      count: number | null;
    }> {
      const rows = tables[table] ?? [];
      const failure = failures[`${op}:${table}`];
      if (failure) {
        return { data: null, error: { message: failure }, count: null };
      }

      const filtered = rows.filter((row) =>
        filters.every(([column, value]) => row[column] === value)
      );

      if (op === "select") {
        if (wantSingle === "maybeSingle") {
          return { data: filtered[0] ?? null, error: null, count: null };
        }
        if (selectOptions.count === "exact") {
          return { data: null, count: filtered.length, error: null };
        }
        return { data: filtered, count: filtered.length, error: null };
      }

      if (op === "upsert") {
        writes.push({ table, op, payload });
        const keyColumns = ["user_id", "template_id"].filter(
          (key) => key in (payload as Row)
        );
        const existing = rows.find((row) =>
          keyColumns.every((key) => row[key] === (payload as Row)[key])
        );
        if (existing) {
          Object.assign(existing, payload as Row);
        } else {
          rows.push({ ...(payload as Row) });
        }
        tables[table] = rows;
        return { data: null, error: null, count: null };
      }

      if (op === "insert") {
        writes.push({ table, op, payload });
        const inserted: Row = {
          id: "sel-1",
          created_at: "2026-12-28T00:00:00.000Z",
          status: "selected",
          ...(payload as Row),
        };
        rows.push(inserted);
        tables[table] = rows;
        if (wantSingle) {
          return { data: inserted, error: null, count: null };
        }
        return { data: [inserted], error: null, count: null };
      }

      // delete
      writes.push({ table, op, payload: filters });
      tables[table] = rows.filter(
        (row) => !filters.every(([column, value]) => row[column] === value)
      );
      return { data: null, error: null, count: null };
    }

    return builder;
  }

  return {
    from(table: string) {
      return makeBuilder(table);
    },
  };
}

const clientHolder: { current: ReturnType<typeof buildFakeClient> | null } = {
  current: null,
};

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => clientHolder.current,
}));

beforeEach(() => {
  clientHolder.current = buildFakeClient({ tables: {} });
});

/* ── Favourites ─────────────────────────────────────────────────────── */

describe("listFavouriteSlugs", () => {
  it("returns the user's favourite template ids", async () => {
    clientHolder.current = buildFakeClient({
      tables: {
        template_favourites: [
          { user_id: "u1", template_id: "exam-preparation" },
          { user_id: "u1", template_id: "monthly-savings-plan" },
          { user_id: "u2", template_id: "start-a-business" },
        ],
      },
    });
    const favourites = await listFavouriteSlugs("u1");
    expect(favourites.has("exam-preparation")).toBe(true);
    expect(favourites.has("monthly-savings-plan")).toBe(true);
    // Other users' rows are never included (RLS backs this in production).
    expect(favourites.has("start-a-business")).toBe(false);
    expect(favourites.size).toBe(2);
  });

  it("fails closed as an empty set on database errors", async () => {
    clientHolder.current = buildFakeClient({
      tables: {},
      failures: { "select:template_favourites": "connection lost" },
    });
    const favourites = await listFavouriteSlugs("u1");
    expect(favourites.size).toBe(0);
  });
});

describe("addFavourite", () => {
  it("rejects unknown template ids before touching the database", async () => {
    const writes: Array<{ table: string; op: string; payload: unknown }> = [];
    clientHolder.current = buildFakeClient({ tables: {}, writes });
    const result = await addFavourite("u1", "not-a-real-template");
    expect(result.ok).toBe(false);
    expect(writes).toHaveLength(0);
  });

  it("upserts only the caller's own row", async () => {
    const writes: Array<{ table: string; op: string; payload: unknown }> = [];
    clientHolder.current = buildFakeClient({ tables: {}, writes });
    const result = await addFavourite("u1", "exam-preparation");
    expect(result.ok).toBe(true);
    expect(writes).toEqual([
      {
        table: "template_favourites",
        op: "upsert",
        payload: { user_id: "u1", template_id: "exam-preparation" },
      },
    ]);
  });

  it("reports honest failure copy on database errors", async () => {
    clientHolder.current = buildFakeClient({
      tables: {},
      failures: { "upsert:template_favourites": "write failed" },
    });
    const result = await addFavourite("u1", "exam-preparation");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toMatch(/couldn't save/i);
    }
  });
});

describe("removeFavourite", () => {
  it("deletes scoped to user AND template", async () => {
    clientHolder.current = buildFakeClient({
      tables: {
        template_favourites: [
          { user_id: "u1", template_id: "exam-preparation" },
          { user_id: "u1", template_id: "monthly-savings-plan" },
        ],
      },
    });
    const result = await removeFavourite("u1", "exam-preparation");
    expect(result.ok).toBe(true);
    const remaining = await listFavouriteSlugs("u1");
    expect(remaining.has("exam-preparation")).toBe(false);
    expect(remaining.has("monthly-savings-plan")).toBe(true);
  });
});

/* ── Saved selections ───────────────────────────────────────────────── */

const validSelection = {
  templateId: "exam-preparation",
  planName: "Finals sprint",
  desiredOutcome: "Pass every module with confidence.",
  planningFrequency: "daily" as const,
  targetDate: "2027-06-01",
  milestones: ["map_syllabus", "assess"],
  activities: ["list_topics", "rate_confidence"],
};

describe("saveTemplateSelection", () => {
  it("stores a personalised copy scoped to the caller", async () => {
    const writes: Array<{ table: string; op: string; payload: unknown }> = [];
    clientHolder.current = buildFakeClient({ tables: {}, writes });
    const result = await saveTemplateSelection("u1", validSelection);
    expect(result.ok).toBe(true);
    expect(writes).toHaveLength(1);
    const write = writes[0];
    expect(write.table).toBe("user_template_selections");
    const payload = write.payload as Row;
    expect(payload.user_id).toBe("u1");
    expect(payload.template_id).toBe("exam-preparation");
    expect(payload.template_name_snapshot).toBe("Exam Preparation");
    expect(payload.plan_name).toBe("Finals sprint");
    expect(payload.milestones).toEqual(["map_syllabus", "assess"]);
  });

  it("rejects unknown templates without writing anything", async () => {
    const writes: Array<{ table: string; op: string; payload: unknown }> = [];
    clientHolder.current = buildFakeClient({ tables: {}, writes });
    const result = await saveTemplateSelection("u1", {
      ...validSelection,
      templateId: "ghost-template",
    });
    expect(result.ok).toBe(false);
    expect(writes).toHaveLength(0);
  });

  it("rejects milestone ids from other templates (copy stays pure)", async () => {
    const writes: Array<{ table: string; op: string; payload: unknown }> = [];
    clientHolder.current = buildFakeClient({ tables: {}, writes });
    const result = await saveTemplateSelection("u1", {
      ...validSelection,
      milestones: ["set_target"], // belongs to monthly-savings-plan
    });
    expect(result.ok).toBe(false);
    expect(writes).toHaveLength(0);
  });

  it("reports honest failure copy on database errors", async () => {
    clientHolder.current = buildFakeClient({
      tables: {},
      failures: { "insert:user_template_selections": "write failed" },
    });
    const result = await saveTemplateSelection("u1", validSelection);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toMatch(/couldn't save/i);
    }
  });
});

describe("countTemplateSelections", () => {
  it("counts only the caller's rows", async () => {
    clientHolder.current = buildFakeClient({
      tables: {
        user_template_selections: [
          { user_id: "u1", template_id: "exam-preparation" },
        ],
      },
    });
    const count = await countTemplateSelections("u1");
    expect(count).toBe(1);
  });

  it("returns 0 on database errors instead of lying", async () => {
    clientHolder.current = buildFakeClient({
      tables: {},
      failures: { "select:user_template_selections": "connection lost" },
    });
    expect(await countTemplateSelections("u1")).toBe(0);
  });
});
