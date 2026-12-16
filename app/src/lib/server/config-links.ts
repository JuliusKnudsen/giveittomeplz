import "server-only";

/** A link from environment config, accepted only if it is a plain https URL (so a typo can never become javascript:). */
export function configuredLink(envName: string): string | null {
  const raw = process.env[envName]?.trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}
