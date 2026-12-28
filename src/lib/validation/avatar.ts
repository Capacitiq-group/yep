/**
 * Avatar upload validation — pure, shared by the browser uploader, the
 * server action and the storage service. Constants mirror the private
 * `avatars` bucket settings defined in migration 0002, so client,
 * server and database agree on the same rules.
 */

import { z } from "zod";

export const AVATAR_MAX_BYTES = 2 * 1024 * 1024; // 2 MB, matches the bucket limit
export const AVATAR_ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const AVATAR_ALLOWED_EXTENSIONS = ["jpg", "jpeg", "png", "webp"] as const;

/**
 * Object paths live in the owner's uid folder:
 *   <uid>/avatar-<timestamp>.<ext>
 * The server validates ownership separately (path must start with the
 * session user's id); this schema constrains the shape itself.
 */
export const avatarPathSchema = z
  .string()
  .regex(
    /^[a-f0-9-]{36}\/avatar-[0-9]+\.(jpg|jpeg|png|webp)$/,
    "Avatar paths must live in the owner's folder with an allowed image extension."
  );

export function isValidAvatarPath(path: string): boolean {
  return avatarPathSchema.safeParse(path).success;
}

/** Extension for a filename if it's one we allow, else null. */
export function avatarExtensionFor(fileName: string): string | null {
  const match = /\.([a-z0-9]+)$/i.exec(fileName.trim());
  if (!match) return null;
  const ext = match[1].toLowerCase();
  return (AVATAR_ALLOWED_EXTENSIONS as readonly string[]).includes(ext) ? ext : null;
}
