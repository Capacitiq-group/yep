/** Pure insight calculations: every line is a count of recorded rows. No AI, no judgments. */
export interface InsightInput {
  seasons: { id: string; title: string; status: string }[];
  activities: { id: string; season_id: string; title: string }[];
  outcomes: { activity_id: string; outcome: string; scene_date: string }[];
  milestones: { season_id: string; status: string }[];
  waiting: { activity_id: string }[];
  changes: { adjustments: unknown }[];
}
export const RETURN_GAP_DAYS = 14;
const DAY = 86_400_000;
const n = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
const shift = (date: string, days: number) => new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10);

export function computeInsights(input: InsightInput, today: string) {
  const count = (o: string) => input.outcomes.filter((x) => x.outcome === o).length;
  const dates = [...new Set(input.outcomes.map((o) => o.scene_date))].sort();
  const returns = dates.filter((d, i) => i > 0 && (Date.parse(d) - Date.parse(dates[i - 1])) / DAY >= RETURN_GAP_DAYS).length;
  const between = (from: string, to: string) => input.outcomes.filter((o) => o.scene_date > from && o.scene_date <= to).length;

  const postponed = new Map<string, number>();
  for (const { adjustments } of input.changes) {
    const list = (adjustments as { postponed?: unknown } | null)?.postponed;
    if (Array.isArray(list)) for (const t of list) if (typeof t === "string") postponed.set(t, (postponed.get(t) ?? 0) + 1);
  }
  const reached = input.milestones.filter((m) => m.status === "completed").length;
  const status = (s: string) => input.seasons.filter((x) => x.status === s).length;

  const sections = [
    { title: "Progress", lines: input.outcomes.length ? [
      `${n(count("done"), "record")} done as planned, ${count("done_differently")} done differently, ${count("partial")} partial and ${count("couldnt")} couldn't.`,
    ] : [] },
    { title: "Returning", lines: dates.length ? [
      `You recorded progress on ${n(dates.length, "day")}.`,
      ...(returns ? [`You came back ${n(returns, "time")} after a gap of ${RETURN_GAP_DAYS} days or more.`] : []),
      `Last 30 days: ${n(between(shift(today, -30), today), "record")}. The 30 days before: ${between(shift(today, -60), shift(today, -30))}.`,
    ] : [] },
    { title: "Planning", lines: [
      ...[...postponed].filter(([, c]) => c > 1).map(([t, c]) => `“${t}” was postponed ${c} times in plan changes.`),
      ...(input.waiting.length ? [`Something outside your control was recorded ${n(input.waiting.length, "time")}.`] : []),
      ...(status("paused") ? [`${n(status("paused"), "Season is", "Seasons are")} paused.`] : []),
    ] },
    { title: "Achievements", lines: [
      ...(reached ? [`${n(reached, "milestone")} reached.`] : []),
      ...(status("completed") ? [`${n(status("completed"), "Season")} currently marked completed.`] : []),
    ] },
  ];

  const bySeason = input.seasons.map((s) => {
    const ids = new Set(input.activities.filter((a) => a.season_id === s.id).map((a) => a.id));
    const own = input.outcomes.filter((o) => ids.has(o.activity_id));
    return { id: s.id, title: s.title, records: own.length,
      finished: own.filter((o) => o.outcome === "done" || o.outcome === "done_differently").length,
      milestones: input.milestones.filter((m) => m.season_id === s.id && m.status === "completed").length };
  });
  return { sections, bySeason };
}
