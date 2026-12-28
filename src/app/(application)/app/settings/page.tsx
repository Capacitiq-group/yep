import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { AvatarUpload } from "@/features/settings/components/avatar-upload";
import { PreferencesForm } from "@/features/settings/components/preferences-form";
import { ProfileForm } from "@/features/settings/components/profile-form";
import { getPreferences, getProfile } from "@/server/auth/profile-service";
import { getAvatarSignedUrl } from "@/server/auth/avatar-service";
import { requireUser } from "@/server/auth/session";
import { getTimezoneList } from "@/lib/validation/profile";

export const metadata = {
  title: "Profile & settings",
  description: "Manage your Yep profile, preferences and avatar.",
};

/**
 * Profile & preferences (Stage 02 scope). Deliberately minimal: the
 * identity fields, locale and the preference switches that exist in
 * the schema today. Deeper personal settings ship in a later stage.
 */
export default async function SettingsPage() {
  const user = await requireUser("/app/settings");
  const profile = await getProfile(user.id);
  const preferences = await getPreferences(user.id);
  const avatarUrl = profile?.avatar_url
    ? await getAvatarSignedUrl(user.id, profile.avatar_url)
    : null;
  const timezones = getTimezoneList();

  const reminderSettings = (preferences?.reminder_settings ?? {}) as {
    enabled?: boolean;
  };

  return (
    <Container className="py-12 sm:py-16">
      <div className="mx-auto flex max-w-3xl flex-col gap-6">
        <div>
          <h1 className="font-display text-h2 font-extrabold text-ink">
            Profile &amp; settings
          </h1>
          <p className="mt-2 text-ink-secondary">
            How Yep greets you and how it behaves. Everything here is private
            to your account.
          </p>
        </div>

        <Card>
          <div className="p-6 sm:p-8">
            <h2 className="font-display text-h3 font-bold text-ink">Avatar</h2>
            <p className="mt-1 text-sm text-ink-secondary">
              Stored privately; rendered through short-lived signed links.
            </p>
            <div className="mt-5">
              <AvatarUpload
                userId={user.id}
                previewUrl={avatarUrl}
                displayName={profile?.display_name ?? user.displayNameFallback}
              />
            </div>
          </div>
        </Card>

        <Card>
          <div className="p-6 sm:p-8">
            <h2 className="font-display text-h3 font-bold text-ink">Profile</h2>
            <p className="mt-1 text-sm text-ink-secondary">
              Your identity and locale across Yep.
            </p>
            <div className="mt-6">
              <ProfileForm
                profile={{
                  display_name: profile?.display_name ?? null,
                  username: profile?.username ?? null,
                  timezone: profile?.timezone ?? "UTC",
                  country: profile?.country ?? null,
                  preferred_language: profile?.preferred_language ?? "en",
                }}
                timezones={timezones}
              />
            </div>
          </div>
        </Card>

        <Card>
          <div className="p-6 sm:p-8">
            <h2 className="font-display text-h3 font-bold text-ink">
              Preferences
            </h2>
            <p className="mt-1 text-sm text-ink-secondary">
              Personal settings for how the app should feel and behave.
            </p>
            <div className="mt-6">
              <PreferencesForm
                preferences={{
                  theme: preferences?.theme ?? "system",
                  scheduling_style: preferences?.scheduling_style ?? null,
                  weekly_review_day: preferences?.weekly_review_day ?? null,
                  reduced_motion: preferences?.reduced_motion ?? false,
                  remindersEnabled: reminderSettings.enabled ?? false,
                }}
              />
            </div>
          </div>
        </Card>

        <Card>
          <div className="p-6 sm:p-8">
            <h2 className="font-display text-h3 font-bold text-ink">Account</h2>
            <p className="mt-1 text-sm text-ink-secondary">
              {user.email ?? "Signed in"} · signing out clears your session on
              this device.
            </p>
            <p className="mt-4 text-sm text-ink-secondary">
              Deeper personal settings — password changes, connected
              services, data export — arrive in a dedicated settings stage.
            </p>
          </div>
        </Card>
      </div>
    </Container>
  );
}
