/**
 * Finds the Google Cloud / Firebase project this server runs in. App Hosting provides FIREBASE_CONFIG
 * (JSON with projectId); other environments usually set one of the explicit variables.
 */
export function detectProjectId(env: Record<string, string | undefined> = process.env): string | undefined {
  const explicit = env.FIREBASE_PROJECT_ID || env.GOOGLE_CLOUD_PROJECT || env.GCLOUD_PROJECT;
  if (explicit) return explicit;
  try {
    const projectId = (JSON.parse(env.FIREBASE_CONFIG ?? "{}") as { projectId?: unknown }).projectId;
    return typeof projectId === "string" && projectId ? projectId : undefined;
  } catch {
    return undefined;
  }
}
