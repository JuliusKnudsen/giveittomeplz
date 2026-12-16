export type SocialProvider = "google" | "microsoft" | "github";

export const ALL_SOCIAL_PROVIDERS: readonly SocialProvider[] = ["google", "microsoft", "github"];

/**
 * Which sign-in buttons to show, from a comma-separated setting such as "google,github".
 * Unset means all of them (handy locally); "none" means email and password only. Unknown names are ignored.
 */
export function parseEnabledProviders(raw: string | undefined | null): SocialProvider[] {
  if (raw === undefined || raw === null || raw.trim() === "") return [...ALL_SOCIAL_PROVIDERS];
  const wanted = new Set(
    raw
      .split(",")
      .map((name) => name.trim().toLowerCase())
      .filter(Boolean),
  );
  return ALL_SOCIAL_PROVIDERS.filter((provider) => wanted.has(provider));
}
