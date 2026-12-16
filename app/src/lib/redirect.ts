const DEFAULT_PATH = "/dashboard";

/**
 * Validates a post-login destination from a query string. Only same-site absolute
 * paths are allowed, so a crafted link cannot send someone to another website.
 */
export function safeNextPath(value: string | null | undefined, fallback = DEFAULT_PATH): string {
  if (!value || !value.startsWith("/")) return fallback;
  // "//host", "/\host" and control characters can be read by browsers as another origin.
  if (value.startsWith("//") || value.includes("\\") || /[\u0000-\u001f\u007f]/.test(value)) return fallback;
  if (value === "/login" || value.startsWith("/login?") || value.startsWith("/login/")) return fallback;
  return value;
}
