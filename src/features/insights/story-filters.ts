export function parseStoryFilters(q: Record<string, string | string[] | undefined>) {
  const one = (k: string) => (typeof q[k] === "string" ? (q[k] as string).trim() : "");
  const date = (k: string) => (/^\d{4}-\d{2}-\d{2}$/.test(one(k)) && !Number.isNaN(Date.parse(one(k))) ? one(k) : "");
  return {
    season: /^[0-9a-f-]{36}$/i.test(one("season")) ? one("season") : "",
    type: /^[a-z_]+$/.test(one("type")) ? one("type") : "",
    from: date("from"),
    to: date("to"),
    // Strip characters that have meaning inside a PostgREST filter string.
    q: one("q").replace(/[,()"\\%_*:]/g, " ").trim().slice(0, 80),
  };
}
export type StoryFilters = ReturnType<typeof parseStoryFilters>;
