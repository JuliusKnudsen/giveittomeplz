import "server-only";
import { adminAuth } from "./firebase-admin";

export interface AuthUser {
  uid: string;
}

const DEV_TOKEN_PREFIX = "dev:";
const DEV_UID_PATTERN = /^[A-Za-z0-9_-]{1,40}$/;

/** Dev tokens are only ever accepted outside production, and only when explicitly enabled. */
export function devAuthEnabled(): boolean {
  return process.env.AUTH_MODE === "dev" && process.env.NODE_ENV !== "production";
}

/** Everyone who has used the dev login since the server started, so the owner's page has people to find. */
const devStore = globalThis as unknown as { __devUsers?: Set<string> };
export const devUsers = () => (devStore.__devUsers ??= new Set<string>());

/** Resolves the signed-in creator from an `Authorization: Bearer <Firebase ID token>` header. */
export async function authenticate(request: Request): Promise<AuthUser | null> {
  const header = request.headers.get("authorization");
  if (!header?.startsWith("Bearer ")) return null;
  const token = header.slice("Bearer ".length).trim();
  if (!token) return null;

  if (token.startsWith(DEV_TOKEN_PREFIX)) {
    const name = token.slice(DEV_TOKEN_PREFIX.length);
    if (!devAuthEnabled() || !DEV_UID_PATTERN.test(name)) return null;
    devUsers().add(`dev-${name}`);
    return { uid: `dev-${name}` };
  }

  // A Firebase token is a JWT. Anything else, such as a list key, is refused without asking Google.
  if (token.split(".").length !== 3) return null;
  try {
    const decoded = await adminAuth().verifyIdToken(token);
    return { uid: decoded.uid };
  } catch {
    return null;
  }
}
