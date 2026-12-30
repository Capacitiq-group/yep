/**
 * Shared in-memory Supabase client stub for service tests.
 *
 * Implements the subset of supabase-js the Stage 07 services use —
 * chained filters (eq/is/in/not/gte/lte), ordering, limits, ranges,
 * insert/update/upsert/delete with mutation capture, maybeSingle/single,
 * count selects and RPC calls — so the REAL service code runs against a
 * predictable data store. Live database behaviour (RLS, constraints,
 * cascades) is asserted separately by the SQL harness in
 * supabase/tests/run-local-tests.mjs (requires a PostgreSQL server).
 */

export type Row = Record<string, unknown>;

/** Column defaults the real database applies on insert. */
const DEFAULT_COLUMN_DEFAULTS: Record<string, Row> = {
  season_activities: { status: "todo", priority: "normal" },
  season_milestones: { status: "active" },
  seasons: { status: "draft" },
  activity_waiting_on: { status: "waiting" },
};

export interface WriteLogEntry {
  table: string;
  op: "insert" | "update" | "upsert" | "delete";
  payload: unknown;
  /** Column filters applied at write time (delete/update). */
  filters: Array<[string, unknown]>;
}

export interface RpcCall {
  fn: string;
  args: Record<string, unknown>;
}

interface FakeClientOptions {
  tables: Record<string, Row[]>;
  /** Injected failure for the operation, keyed "op:table" (insert:seasons) or "rpc:fn". */
  failures?: Record<string, string>;
  writes?: WriteLogEntry[];
  rpcs?: RpcCall[];
  /** Sequence returned for `.select().single()` inserts (ids). */
  insertIds?: string[];
  /** The JWT identity the emulated auth.uid() RPCs run as. */
  authUserId?: string | null;
}

/** Resolve a column reference, including PostgREST `col->>key`. */
function resolveColumn(row: Row, column: string): unknown {
  const arrow = column.match(/^(.+?)->>(\w+)$/);
  if (arrow) {
    const base = row[arrow[1]];
    if (typeof base === "object" && base !== null) {
      return (base as Row)[arrow[2]];
    }
    return undefined;
  }
  return row[column];
}

function compareDates(a: unknown, b: unknown): number {
  const av = String(a ?? "");
  const bv = String(b ?? "");
  return av < bv ? -1 : av > bv ? 1 : 0;
}

export function buildFakeClient({ tables, failures = {}, writes = [], rpcs = [], insertIds, authUserId = null }: FakeClientOptions) {
  let insertCounter = 0;
  let rpcCounter = 0;
  // Live identity holder: tests may switch the emulated JWT subject
  // between calls (client.authUserId = OTHER).
  const identity = { userId: authUserId as string | null };

  /**
   * Emulate the migration-0006 `create_season_with_content` SECURITY
   * DEFINER RPC: one "transaction" that inserts the Season, its
   * milestones and its activities, flips the selection to 'converted'
   * and dedupes repeats (same submission key / already-linked selection)
   * to the original Season id. Mirrors the SQL contract so the REAL
   * service code can be tested end-to-end; live SQL behaviour is
   * asserted by supabase/tests/run-local-tests.mjs section N.
   */
  function emulateCreateSeasonWithContent(args: Record<string, unknown>) {
    const failure = failures["rpc:create_season_with_content"];
    if (failure) return { data: null, error: { message: failure, code: "P0001" }, count: null };
    const caller = identity.userId;
    if (!caller) {
      return {
        data: null,
        error: { message: "create_season_with_content requires an authenticated user", code: "42501" },
        count: null,
      };
    }

    const season = (args.p_season ?? {}) as Row;
    const milestones = Array.isArray(args.p_milestones) ? (args.p_milestones as Row[]) : [];
    const activities = Array.isArray(args.p_activities) ? (args.p_activities as Row[]) : [];

    const selectionId = String(season.template_selection_id ?? "") || null;
    const submissionKey = String(season.submission_key ?? "") || null;

    // One Season per selection, ever.
    if (selectionId) {
      const existing = (tables.seasons ?? []).find(
        (row) => row.user_id === caller && row.template_selection_id === selectionId
      );
      if (existing) return { data: existing.id as string, error: null, count: null };
    }

    // One Season per (user, submission key).
    if (submissionKey) {
      const existing = (tables.seasons ?? []).find(
        (row) => row.user_id === caller && row.submission_key === submissionKey
      );
      if (existing) return { data: existing.id as string, error: null, count: null };
    }

    const seasonId = `row-seasons-rpc-${rpcCounter + 1}`;
    rpcCounter += 1;
    const seasonRow: Row = {
      status: "active",
      created_at: "2026-12-28T00:00:00.000Z",
      updated_at: "2026-12-28T00:00:00.000Z",
      ...season,
      user_id: caller,
      id: seasonId,
    };
    tables.seasons = [...(tables.seasons ?? []), seasonRow];

    const insertedMilestoneIds = new Map<string, string>();
    milestones.forEach((milestone, index) => {
      const id = `row-milestones-rpc-${rpcCounter}-${index}`;
      const title = String(milestone.title ?? "");
      if (!insertedMilestoneIds.has(title)) insertedMilestoneIds.set(title, id);
      tables.season_milestones = [
        ...(tables.season_milestones ?? []),
        {
          status: "active",
          created_at: "2026-12-28T00:00:00.000Z",
          updated_at: "2026-12-28T00:00:00.000Z",
          season_id: seasonId,
          user_id: caller,
          title,
          position: index,
          id,
        },
      ];
    });

    activities.forEach((activity, index) => {
      const title = String(activity.title ?? "");
      tables.season_activities = [
        ...(tables.season_activities ?? []),
        {
          status: "todo",
          priority: "normal",
          created_at: "2026-12-28T00:00:00.000Z",
          updated_at: "2026-12-28T00:00:00.000Z",
          season_id: seasonId,
          milestone_id:
            (activity.milestone && insertedMilestoneIds.get(String(activity.milestone))) || null,
          user_id: caller,
          title,
          position: index,
          id: `row-activities-rpc-${rpcCounter}-${index}`,
        },
      ];
    });

    if (selectionId) {
      tables.user_template_selections = (tables.user_template_selections ?? []).map((row) =>
        row.id === selectionId && row.user_id === caller
          ? { ...row, status: "converted", updated_at: "2026-12-28T00:00:00.000Z" }
          : row
      );
    }

    return { data: seasonId, error: null, count: null };
  }



  /**
   * Emulate the migration-0007 `set_template_selection_status` SECURITY
   * DEFINER RPC: verifies the selection belongs to the JWT subject,
   * refuses converted copies, accepts only 'selected'/'dismissed', and
   * flips the status in place. Mirrors the SQL contract so the REAL
   * service code is tested end-to-end.
   */
  function emulateSetTemplateSelectionStatus(args: Record<string, unknown>) {
    const failure = failures["rpc:set_template_selection_status"];
    // Injected infrastructure failures carry no Postgres error code —
    // exactly like a dropped connection in production — so the service
    // reports them through its honest "try again" path rather than
    // mistaking them for a domain refusal.
    if (failure) return { data: null, error: { message: failure }, count: null };
    const caller = identity.userId;
    if (!caller) {
      return {
        data: null,
        error: { message: "set_template_selection_status requires an authenticated user", code: "42501" },
        count: null,
      };
    }

    const selectionId = String(args.p_selection_id ?? "");
    const status = String(args.p_status ?? "");

    if (status !== "selected" && status !== "dismissed") {
      return {
        data: null,
        error: { message: "status must be 'selected' or 'dismissed'", code: "22023" },
        count: null,
      };
    }

    const row = (tables.user_template_selections ?? []).find(
      (candidate) => candidate.id === selectionId && candidate.user_id === caller
    );
    if (!row) {
      return {
        data: null,
        error: { message: "selection not found for this user", code: "P0002" },
        count: null,
      };
    }
    if (row.status === "converted") {
      return {
        data: null,
        error: { message: "selection already converted to a Season", code: "P0001" },
        count: null,
      };
    }

    row.status = status;
    row.updated_at = "2026-12-28T00:00:00.000Z";
    return { data: null, error: null, count: null };
  }

  function makeBuilder(table: string) {
    let op: "select" | "insert" | "update" | "upsert" | "delete" | "rpc" = "select";
    let payload: Row | null = null;
    let selectOptions: { count?: string; head?: boolean } = {};
    let wantSingle: "single" | "maybeSingle" | null = null;
    const filters: Array<[string, unknown]> = [];
    let conflictKeys: string[] | null = null;
    let isNullColumn: string | null = null;
    let inFilter: { column: string; values: unknown[] } | null = null;
    let notNullColumn: string | null = null;
    const rangeFilters: Array<{ column: string; gte?: unknown; lte?: unknown }> = [];
    let orderColumn: string | null = null;
    let orderAscending = true;
    let limitCount: number | null = null;
    let rangeStart: number | null = null;
    let rangeEnd: number | null = null;

    const builder = {
      select(columns?: unknown, options?: { count?: string; head?: boolean }) {
        selectOptions = options ?? {};
        return builder;
      },
      eq(column: string, value: unknown) {
        filters.push([column, value]);
        return builder;
      },
      is(column: string, value: null) {
        if (value === null) isNullColumn = column;
        return builder;
      },
      in(column: string, values: unknown[]) {
        inFilter = { column, values };
        return builder;
      },
      not(column: string, _operator: string, value: null) {
        if (value === null) notNullColumn = column;
        return builder;
      },
      gte(column: string, value: unknown) {
        rangeFilters.push({ column, gte: value });
        return builder;
      },
      lte(column: string, value: unknown) {
        rangeFilters.push({ column, lte: value });
        return builder;
      },
      order(column: string, options?: { ascending?: boolean }) {
        orderColumn = column;
        orderAscending = options?.ascending ?? true;
        return builder;
      },
      limit(count: number) {
        limitCount = count;
        return builder;
      },
      range(start: number, end: number) {
        rangeStart = start;
        rangeEnd = end;
        return builder;
      },
      insert(row: Row) {
        op = "insert";
        payload = row;
        return builder;
      },
      update(row: Row) {
        op = "update";
        payload = row;
        return builder;
      },
      upsert(row: Row, options?: { onConflict?: string }) {
        op = "upsert";
        payload = row;
        conflictKeys = options?.onConflict?.split(",").map((key) => key.trim()) ?? null;
        return builder;
      },
      delete() {
        op = "delete";
        return builder;
      },
      rpc(fn: string, args: Record<string, unknown> = {}) {
        op = "rpc";
        rpcs.push({ fn, args });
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

    function applyFilters(rows: Row[]): Row[] {
      let filtered = rows.filter((row) =>
        filters.every(([column, value]) => resolveColumn(row, column) === value)
      );
      if (isNullColumn) {
        filtered = filtered.filter((row) => resolveColumn(row, isNullColumn as string) === null);
      }
      if (notNullColumn) {
        filtered = filtered.filter((row) => resolveColumn(row, notNullColumn as string) !== null);
      }
      if (inFilter) {
        filtered = filtered.filter((row) =>
          (inFilter as { column: string; values: unknown[] }).values.includes(
            resolveColumn(row, (inFilter as { column: string }).column)
          )
        );
      }
      for (const range of rangeFilters) {
        if (range.gte !== undefined) {
          filtered = filtered.filter((row) => compareDates(resolveColumn(row, range.column), range.gte) >= 0);
        }
        if (range.lte !== undefined) {
          filtered = filtered.filter((row) => compareDates(resolveColumn(row, range.column), range.lte) <= 0);
        }
      }
      return filtered;
    }

    async function run(): Promise<{
      data: Row | Row[] | null;
      error: { message: string; code?: string } | null;
      count: number | null;
    }> {
      const rows = tables[table] ?? [];
      const failure = failures[`${op}:${table}`];
      if (failure) {
        return { data: null, error: { message: failure }, count: null };
      }

      // RPC resolves immediately (mark_template_selection_converted …).
      if (op === "rpc") {
        return { data: null, error: null, count: null };
      }

      if (op === "select") {
        let filtered = applyFilters(rows);
        if (orderColumn) {
          filtered = [...filtered].sort((a, b) => {
            const result = compareDates(a[orderColumn as string], b[orderColumn as string]);
            return orderAscending ? result : -result;
          });
        }
        if (rangeStart !== null && rangeEnd !== null) {
          filtered = filtered.slice(rangeStart, rangeEnd + 1);
        }
        if (limitCount !== null) {
          filtered = filtered.slice(0, limitCount);
        }
        if (wantSingle === "maybeSingle") {
          return { data: filtered[0] ?? null, error: null, count: null };
        }
        if (wantSingle === "single") {
          return { data: filtered[0] ?? null, error: filtered.length === 0 ? { message: "no rows" } : null, count: null };
        }
        if (selectOptions.count === "exact") {
          return { data: selectOptions.head ? null : filtered, count: filtered.length, error: null };
        }
        return { data: filtered, count: filtered.length, error: null };
      }

      if (op === "insert") {
        writes.push({ table, op, payload, filters });
        const rowsToInsert = Array.isArray(payload) ? payload : [payload];
        const inserted: Row[] = [];
        for (const row of rowsToInsert) {
          const id = insertIds?.[insertCounter] ?? `row-${table}-${insertCounter + 1}`;
          insertCounter += 1;
          const full: Row = {
            // Database column defaults the client omits.
            ...(DEFAULT_COLUMN_DEFAULTS[table] ?? {}),
            created_at: "2026-12-28T00:00:00.000Z",
            updated_at: "2026-12-28T00:00:00.000Z",
            recorded_at: "2026-12-28T00:00:00.000Z",
            occurred_at: "2026-12-28T00:00:00.000Z",
            ...((row as Row) ?? {}),
            id,
          };
          rows.push(full);
          inserted.push(full);
        }
        tables[table] = rows;
        if (wantSingle) {
          return { data: inserted[0] ?? null, error: null, count: null };
        }
        return { data: inserted, error: null, count: null };
      }

      if (op === "update") {
        writes.push({ table, op, payload, filters });
        const updatedRows: Row[] = [];
        for (const row of applyFilters(rows)) {
          Object.assign(row, payload as Row);
          updatedRows.push(row);
        }
        tables[table] = rows;
        // With a select() chain the real API returns the affected rows;
        // a plain update returns an empty array.
        if (wantSingle === "single") {
          return {
            data: updatedRows[0] ?? null,
            error: updatedRows.length === 0 ? { message: "no rows" } : null,
            count: updatedRows.length,
          };
        }
        if (wantSingle === "maybeSingle") {
          return { data: updatedRows[0] ?? null, error: null, count: updatedRows.length };
        }
        return { data: [], error: null, count: updatedRows.length };
      }

      if (op === "upsert") {
        writes.push({ table, op, payload, filters });
        const keyColumns =
          conflictKeys ??
          Object.keys(payload as Row).filter((key) =>
            ["user_id", "template_id", "activity_id", "season_id"].includes(key)
          );
        const existing = rows.find((row) =>
          keyColumns.every((key) => row[key] === (payload as Row)[key])
        );
        let upserted: Row;
        if (existing) {
          Object.assign(existing, payload as Row);
          upserted = existing;
        } else {
          upserted = { ...(payload as Row) };
          rows.push(upserted);
        }
        tables[table] = rows;
        if (wantSingle === "single") {
          return { data: upserted, error: null, count: null };
        }
        return { data: null, error: null, count: null };
      }

      // delete
      writes.push({ table, op, payload: null, filters });
      const doomed = new Set(applyFilters(rows));
      tables[table] = rows.filter((row) => !doomed.has(row));
      return { data: null, error: null, count: null };
    }

    return builder;
  }

  return {
    from(table: string) {
      return makeBuilder(table);
    },
    rpc(fn: string, args: Record<string, unknown> = {}) {
      rpcs.push({ fn, args });
      if (fn === "create_season_with_content") {
        return Promise.resolve(emulateCreateSeasonWithContent(args));
      }
      if (fn === "set_template_selection_status") {
        return Promise.resolve(emulateSetTemplateSelectionStatus(args));
      }
      return Promise.resolve({ data: null, error: null, count: null });
    },
    /** Direct access for assertions (mirror of the store). */
    tables,
    writes,
    rpcs,
    /** The JWT identity emulated auth.uid() RPCs run as (mutable per test). */
    get authUserId() {
      return identity.userId;
    },
    set authUserId(value: string | null) {
      identity.userId = value;
    },
  };
}

export type FakeClient = ReturnType<typeof buildFakeClient>;
