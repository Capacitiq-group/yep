-- ──────────────────────────────────────────────────────────────────────
-- Migration 0002 — Private storage buckets
--
-- Prepares Supabase Storage for user-owned content:
--   avatars   private bucket, ≤ 2 MB, images only.
--             Rendered through short-lived signed URLs, never public.
--   evidence  private bucket, ≤ 10 MB, for progress evidence the user
--             attaches in later stages (photos, screenshots, receipts,
--             documents). Never publicly accessible.
--
-- Access model: every object must live inside a first-level folder
-- named after the owner's auth uid, e.g.
--     avatars/<uid>/avatar-1712345678.png
--     evidence/<uid>/<scene-id>/receipt.pdf
-- Policies below enforce that shape for SELECT/INSERT/UPDATE/DELETE, so
-- no user can read, write, overwrite or delete another user's files.
--
-- Bucket settings are applied idempotently (ON CONFLICT DO UPDATE) so
-- re-running this migration keeps limits and MIME lists in sync.
-- ──────────────────────────────────────────────────────────────────────

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  false,
  2 * 1024 * 1024,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
  set public            = excluded.public,
      file_size_limit   = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'evidence',
  'evidence',
  false,
  10 * 1024 * 1024,
  array[
    'image/jpeg', 'image/png', 'image/webp', 'image/gif',
    'application/pdf'
  ]
)
on conflict (id) do update
  set public            = excluded.public,
      file_size_limit   = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- ──────────────────────────────────────────────────────────────────────
-- Storage policies
-- storage.objects has its own RLS in Supabase; these policies add the
-- Yep ownership rules on top of the default storage policies.
-- `(storage.foldername(name))[1]` is the first path segment — the
-- owner's uid. Identity always comes from auth.uid(), never from the
-- client.
-- ──────────────────────────────────────────────────────────────────────

-- Avatars ──────────────────────────────────────────────────────────────
drop policy if exists "avatars: select own files" on storage.objects;
create policy "avatars: select own files"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "avatars: insert own files" on storage.objects;
create policy "avatars: insert own files"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "avatars: update own files" on storage.objects;
create policy "avatars: update own files"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "avatars: delete own files" on storage.objects;
create policy "avatars: delete own files"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Evidence ─────────────────────────────────────────────────────────────
drop policy if exists "evidence: select own files" on storage.objects;
create policy "evidence: select own files"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'evidence'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "evidence: insert own files" on storage.objects;
create policy "evidence: insert own files"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'evidence'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "evidence: update own files" on storage.objects;
create policy "evidence: update own files"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'evidence'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'evidence'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "evidence: delete own files" on storage.objects;
create policy "evidence: delete own files"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'evidence'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
