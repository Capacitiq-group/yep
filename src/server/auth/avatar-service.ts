import "server-only";

import { createClient } from "@/lib/supabase/server";
import {
  isValidAvatarPath,
  avatarExtensionFor,
} from "@/lib/validation/avatar";

/**
 * Avatar storage helpers (server-side).
 *
 * Bytes are uploaded by the browser straight into the private
 * `avatars` bucket; the bucket policies (migration 0002) enforce that
 * an object can only land inside the uploader's own uid folder. This
 * module handles everything that must not trust the client:
 *   * validating the object path before storing it on the profile,
 *   * producing short-lived signed URLs for rendering,
 *   * deleting replaced avatar objects.
 *
 * Evidence uploads (later stage) will follow the same shape.
 */

const SIGNED_URL_TTL_SECONDS = 60 * 60; // 1 hour

export interface AvatarValidation {
  ok: boolean;
  message?: string;
}

/**
 * Validate an object path uploaded by the browser before persisting it
 * on the profile. The path must sit in the user's own folder and use
 * an allowed extension. Defence in depth: the bucket policy already
 * blocked cross-user uploads at the storage layer.
 */
export function validateAvatarPath(userId: string, path: string): AvatarValidation {
  if (!isValidAvatarPath(path)) {
    return { ok: false, message: "Unsupported avatar path." };
  }
  if (!path.startsWith(`${userId}/`)) {
    return { ok: false, message: "Avatars must live in your own folder." };
  }
  return { ok: true };
}

/**
 * Build a short-lived signed URL for a private avatar object.
 * Returns null for missing/unreadable objects so callers can render
 * the fallback (initials) instead of a broken image.
 */
export async function getAvatarSignedUrl(
  userId: string,
  path: string
): Promise<string | null> {
  if (!validateAvatarPath(userId, path).ok) return null;
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.storage
      .from("avatars")
      .createSignedUrl(path, SIGNED_URL_TTL_SECONDS);
    if (error || !data) return null;
    return data.signedUrl;
  } catch (error) {
    console.error(
      `[avatar] signed URL failed for ${userId}:`,
      error instanceof Error ? error.message : error
    );
    return null;
  }
}

/**
 * Persist a validated avatar path on the profile and remove the object
 * it replaces (cleanup happens best-effort AFTER the profile update
 * succeeds, so a failed cleanup never loses the new avatar).
 */
export async function setAvatar(
  userId: string,
  path: string,
  previousPath: string | null
): Promise<AvatarValidation> {
  const validation = validateAvatarPath(userId, path);
  if (!validation.ok) return validation;

  const supabase = await createClient();
  const { error } = await supabase
    .from("user_profiles")
    .update({ avatar_url: path })
    .eq("id", userId);

  if (error) {
    console.error(`[avatar] profile update failed for ${userId}: ${error.message}`);
    return { ok: false, message: "Couldn't save the avatar. Please try again." };
  }

  if (previousPath && previousPath !== path) {
    await removeAvatarObject(userId, previousPath);
  }

  return { ok: true };
}

/** Delete an avatar object owned by the user. Best-effort. */
export async function removeAvatarObject(
  userId: string,
  path: string
): Promise<void> {
  if (!path.startsWith(`${userId}/`)) return;
  try {
    const supabase = await createClient();
    await supabase.storage.from("avatars").remove([path]);
  } catch (error) {
    console.error(
      `[avatar] removal failed for ${userId}:`,
      error instanceof Error ? error.message : error
    );
  }
}

/** Extensions allowed for avatar uploads come from the shared rules. */
export { avatarExtensionFor };
