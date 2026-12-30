import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  getTemplateSelection,
  listRecentlyUsedTemplateIds,
  listTemplateSelections,
  setTemplateSelectionStatus,
  updateTemplateSelection,
} from "@/server/templates/service";
import { buildFakeClient, type FakeClient } from "../stubs/fake-supabase";

/**
 * Personalised-copy service tests (Workstream 3): listing, ownership,
 * content editing, lifecycle transitions and recently-used derivation —
 * all against the REAL service code with the shared fake client (whose
 * RPC emulation mirrors the migration-0007 SQL contract).
 */

const UID = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const COPY = "44444444-4444-4444-8444-444444444444";
const COPY2 = "44444444-4444-4444-8444-444444444445";

const holder: { client: FakeClient | null } = { client: null };

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => holder.client,
}));

function selectionRow(overrides: Record<string, unknown> = {}) {
  return {
    id: COPY,
    user_id: UID,
    template_id: "monthly-savings-plan",
    template_name_snapshot: "Monthly Savings Plan",
    plan_name: "Save for my emergency fund",
    desired_outcome: "Three months of expenses set aside",
    planning_frequency: "weekly",
    target_date: null,
    // Real monthly-savings-plan ids — copies can only ever carry ids
    // that belong to the template they came from.
    milestones: ["set_target", "map_money", "automate"],
    activities: ["choose_amount", "payday_transfer", "log_deposits"],
    status: "selected",
    created_at: "2026-12-01T09:00:00.000Z",
    updated_at: "2026-12-01T09:00:00.000Z",
    ...overrides,
  };
}

beforeEach(() => {
  holder.client = buildFakeClient({
    tables: {
      user_template_selections: [selectionRow()],
    },
    authUserId: UID,
  });
});

describe("listTemplateSelections", () => {
  it("returns the caller's copies newest first with mapped fields", async () => {
    holder.client!.tables.user_template_selections = [
      selectionRow({ id: COPY2, plan_name: "Second copy", created_at: "2026-12-20T09:00:00.000Z" }),
      selectionRow(),
    ];

    const copies = await listTemplateSelections(UID);
    expect(copies.map((copy) => copy.planName)).toEqual([
      "Second copy",
      "Save for my emergency fund",
    ]);
    expect(copies[1]).toMatchObject({
      id: COPY,
      templateId: "monthly-savings-plan",
      status: "selected",
      milestones: expect.arrayContaining(["set_target"]),
    });
  });

  it("never returns another user's copies", async () => {
    holder.client!.tables.user_template_selections.push(
      selectionRow({ id: COPY2, user_id: OTHER, plan_name: "Not mine" })
    );

    const copies = await listTemplateSelections(UID);
    expect(copies).toHaveLength(1);
    expect(copies[0].id).toBe(COPY);
  });
});

describe("getTemplateSelection", () => {
  it("returns the caller's own copy", async () => {
    const copy = await getTemplateSelection(UID, COPY);
    expect(copy?.planName).toBe("Save for my emergency fund");
  });

  it("answers foreign ownership and missing rows identically with null", async () => {
    expect(await getTemplateSelection(OTHER, COPY)).toBeNull();
    expect(
      await getTemplateSelection(UID, "99999999-9999-4999-8999-999999999999")
    ).toBeNull();
  });
});

describe("updateTemplateSelection", () => {
  const validInput = {
    planName: "Emergency fund, round two",
    desiredOutcome: "Four months of expenses",
    planningFrequency: "weekly" as const,
    targetDate: "2026-06-30",
    milestones: ["set_target", "map_money"],
    activities: ["choose_amount", "payday_transfer"],
  };

  it("edits the content of an own copy and keeps identity fields", async () => {
    const result = await updateTemplateSelection(UID, COPY, validInput);
    expect(result.ok).toBe(true);

    const write = holder.client!.writes.find(
      (w) => w.table === "user_template_selections" && w.op === "update"
    );
    expect(write?.payload).toMatchObject({
      plan_name: "Emergency fund, round two",
      desired_outcome: "Four months of expenses",
      milestones: ["set_target", "map_money"],
    });
    // Identity and origin are not part of the write payload at all.
    expect(write?.payload).not.toHaveProperty("user_id");
    expect(write?.payload).not.toHaveProperty("template_id");
    expect(write?.payload).not.toHaveProperty("status");

    const row = holder.client!.tables.user_template_selections[0];
    expect(row.template_id).toBe("monthly-savings-plan");
    expect(row.status).toBe("selected");
  });

  it("refuses to edit another user's copy", async () => {
    const result = await updateTemplateSelection(OTHER, COPY, validInput);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("isn't yours");
    }
    const row = holder.client!.tables.user_template_selections[0];
    expect(row.plan_name).toBe("Save for my emergency fund");
  });

  it("refuses to edit a copy that already became a Season", async () => {
    holder.client!.tables.user_template_selections[0].status = "converted";

    const result = await updateTemplateSelection(UID, COPY, validInput);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("already became a Season");
    }
  });

  it("rejects milestone ids that do not belong to the original template", async () => {
    const result = await updateTemplateSelection(UID, COPY, {
      ...validInput,
      milestones: ["set_target", "not_from_this_template"],
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("doesn't belong");
    }
  });

  it("rejects empty plan names without writing", async () => {
    const result = await updateTemplateSelection(UID, COPY, {
      ...validInput,
      planName: "   ",
    });
    expect(result.ok).toBe(false);
    expect(
      holder.client!.writes.filter(
        (w) => w.table === "user_template_selections" && w.op === "update"
      ).length
    ).toBe(0);
  });
});

describe("setTemplateSelectionStatus", () => {
  it("dismisses and restores through the status RPC", async () => {
    const dismissed = await setTemplateSelectionStatus(UID, COPY, "dismissed");
    expect(dismissed.ok).toBe(true);
    expect(holder.client!.tables.user_template_selections[0].status).toBe("dismissed");

    const restored = await setTemplateSelectionStatus(UID, COPY, "selected");
    expect(restored.ok).toBe(true);
    expect(holder.client!.tables.user_template_selections[0].status).toBe("selected");

    expect(holder.client!.rpcs).toEqual([
      { fn: "set_template_selection_status", args: { p_selection_id: COPY, p_status: "dismissed" } },
      { fn: "set_template_selection_status", args: { p_selection_id: COPY, p_status: "selected" } },
    ]);
  });

  it("surfaces the converted-copy refusal honestly", async () => {
    holder.client!.tables.user_template_selections[0].status = "converted";

    const result = await setTemplateSelectionStatus(UID, COPY, "dismissed");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("already became a Season");
    }
  });

  it("reports unknown copies as a failure, not a silent success", async () => {
    const result = await setTemplateSelectionStatus(
      UID,
      "99999999-9999-4999-8999-999999999999",
      "dismissed"
    );
    expect(result.ok).toBe(false);
  });

  it("reports infrastructure failures honestly", async () => {
    const failing = buildFakeClient({
      tables: { user_template_selections: [selectionRow()] },
      failures: { "rpc:set_template_selection_status": "connection refused" },
      authUserId: UID,
    });
    holder.client = failing;

    const result = await setTemplateSelectionStatus(UID, COPY, "dismissed");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("Try again");
    }
  });
});

describe("listRecentlyUsedTemplateIds", () => {
  it("derives recently personalised templates newest-first, deduplicated", async () => {
    holder.client!.tables.user_template_selections = [
      selectionRow({ id: "44444444-4444-4444-8444-444444444446", template_id: "exam-preparation", created_at: "2026-12-25T09:00:00.000Z" }),
      selectionRow({ id: COPY2, template_id: "exam-preparation", created_at: "2026-12-10T09:00:00.000Z" }),
      selectionRow({ created_at: "2026-12-05T09:00:00.000Z" }),
    ];

    const recent = await listRecentlyUsedTemplateIds(UID, 4);
    expect(recent).toEqual(["exam-preparation", "monthly-savings-plan"]);
  });

  it("drops template ids that are no longer in the catalogue", async () => {
    holder.client!.tables.user_template_selections = [
      selectionRow({ template_id: "deleted-template" }),
    ];

    const recent = await listRecentlyUsedTemplateIds(UID, 4);
    expect(recent).toEqual([]);
  });

  it("respects the limit", async () => {
    holder.client!.tables.user_template_selections = [
      selectionRow({ id: "44444444-4444-4444-8444-444444444446", template_id: "exam-preparation", created_at: "2026-12-25T09:00:00.000Z" }),
      selectionRow({ created_at: "2026-12-05T09:00:00.000Z" }),
    ];

    const recent = await listRecentlyUsedTemplateIds(UID, 1);
    expect(recent).toEqual(["exam-preparation"]);
  });
});
