"use client";

import { useActionState, useEffect, useRef, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { SubmitButton } from "@/components/ui/submit-button";
import { idleState } from "@/lib/auth/action-state";
import { createClient } from "@/lib/supabase/client";
import { AVATAR_MAX_BYTES } from "@/lib/validation/avatar";
import { updateAvatarAction } from "@/server/auth/actions";

/**
 * Avatar upload.
 *
 * Flow: the browser validates and previews the file, uploads it
 * straight into the private `avatars` bucket under the owner's uid
 * folder (enforced by the bucket policy), then asks the server action
 * to validate the path and persist it on the profile. The identity in
 * the path comes from the session server-side; the client cannot
 * point the profile at another user's object.
 */

interface AvatarUploadProps {
  userId: string;
  /** Signed URL of the current avatar (null → initials fallback). */
  previewUrl: string | null;
  displayName: string | null;
}

const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export function AvatarUpload({ userId, previewUrl, displayName }: AvatarUploadProps) {
  const [state, formAction] = useActionState(updateAvatarAction, idleState);
  const [file, setFile] = useState<File | null>(null);
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [clientError, setClientError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Revoke object URLs when the preview changes or the component unmounts.
  useEffect(() => {
    return () => {
      if (localPreview) URL.revokeObjectURL(localPreview);
    };
  }, [localPreview]);

  function onFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    setClientError(null);
    const selected = event.target.files?.[0] ?? null;
    if (!selected) {
      setFile(null);
      return;
    }
    if (!(ACCEPTED_TYPES as readonly string[]).includes(selected.type)) {
      setClientError("Choose a JPG, PNG or WebP image.");
      event.target.value = "";
      setFile(null);
      return;
    }
    if (selected.size > AVATAR_MAX_BYTES) {
      setClientError("Images can be up to 2 MB.");
      event.target.value = "";
      setFile(null);
      return;
    }
    setFile(selected);
    setLocalPreview(URL.createObjectURL(selected));
  }

  async function uploadAndSubmit() {
    if (!file) return;
    setClientError(null);
    setUploading(true);

    try {
      const supabase = createClient();
      const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
      const path = `${userId}/avatar-${Date.now()}.${extension}`;

      const { error } = await supabase.storage.from("avatars").upload(path, file, {
        cacheControl: "3600",
        contentType: file.type,
      });

      if (error) {
        console.error("[avatar] upload failed:", error.message);
        setClientError(
          "The upload was rejected. Check the file type and size, then try again."
        );
        return;
      }

      // Persist the validated path through the server action.
      const formData = new FormData();
      formData.set("path", path);
      const result = await updateAvatarAction(idleState, formData);
      if (result.status === "error") {
        setClientError(result.message ?? "Couldn't save the avatar.");
      } else {
        setFile(null);
        if (inputRef.current) inputRef.current.value = "";
        setLocalPreview(null);
      }
    } catch (error) {
      console.error("[avatar] unexpected failure:", error);
      setClientError("Something went wrong uploading your avatar. Please try again.");
    } finally {
      setUploading(false);
    }
  }

  const initials = (displayName ?? "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  const shownPreview = file ? localPreview : previewUrl;

  return (
    <div className="flex flex-col gap-4">
      {state.status === "error" ? (
        <Alert variant="error" title={state.title ?? "Not saved"}>
          {state.message}
        </Alert>
      ) : null}
      {state.status === "success" ? (
        <Alert variant="success" title={state.title ?? "Saved"}>
          {state.message}
        </Alert>
      ) : null}
      {clientError ? (
        <Alert variant="error" title="Upload problem">
          {clientError}
        </Alert>
      ) : null}

      <div className="flex items-center gap-4">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-surface-muted">
          {shownPreview ? (
            // eslint-disable-next-line @next/next/no-img-element -- signed private URL, not a public static asset
            <img src={shownPreview} alt="Your avatar" className="h-full w-full object-cover" />
          ) : (
            <span aria-hidden="true" className="font-display text-lg font-extrabold text-ink-secondary">
              {initials || "Y"}
            </span>
          )}
        </div>

        <div className="flex flex-col gap-2 text-sm text-ink-secondary">
          <label
            htmlFor="avatar-file"
            className="inline-flex h-11 cursor-pointer items-center justify-center rounded-xl border border-border-strong bg-surface px-4 font-bold text-ink transition-colors duration-200 ease-out-soft hover:bg-surface-muted"
          >
            {shownPreview ? "Replace image" : "Choose image"}
            <input
              ref={inputRef}
              id="avatar-file"
              name="avatarFile"
              type="file"
              accept={ACCEPTED_TYPES.join(",")}
              className="sr-only"
              onChange={onFileChange}
            />
          </label>
          <p className="text-xs">JPG, PNG or WebP · up to 2 MB</p>
        </div>
      </div>

      {file ? (
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={uploadAndSubmit}
            disabled={uploading}
            aria-disabled={uploading}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-accent-strong px-5 font-bold text-white transition-[background-color] duration-200 ease-out-soft hover:bg-accent-strong-hover active:translate-y-px disabled:pointer-events-none disabled:opacity-45"
          >
            {uploading ? "Uploading…" : "Save avatar"}
          </button>
          <button
            type="button"
            onClick={() => {
              setFile(null);
              setLocalPreview(null);
              if (inputRef.current) inputRef.current.value = "";
            }}
            disabled={uploading}
            className="text-sm font-bold text-accent-strong hover:underline disabled:opacity-45"
          >
            Cancel
          </button>
        </div>
      ) : null}

      {previewUrl ? (
        <form action={formAction}>
          <input type="hidden" name="remove" value="true" />
          <SubmitButton variant="ghost" size="sm" className="text-danger hover:bg-danger-soft">
            Remove avatar
          </SubmitButton>
        </form>
      ) : null}
    </div>
  );
}

