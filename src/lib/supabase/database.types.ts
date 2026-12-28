/**
 * PLACEHOLDER — Supabase database type map.
 *
 * Once the first migration exists (Seasons/Milestones stage), generate
 * the real types and replace this file:
 *
 *   npx supabase gen types typescript \
 *     --project-id "$SUPABASE_PROJECT_ID" \
 *     --schema public > src/lib/supabase/database.types.ts
 *
 * Keep the exported `Database` name: Supabase clients will then pass it
 * as their generic (`createClient<Database>()`) for end-to-end typing.
 * Do not hand-write tables here — generated types are the source of
 * truth and hand-written ones drift silently.
 */
export type Database = Record<string, unknown>;
