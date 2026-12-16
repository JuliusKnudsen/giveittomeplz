import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

const ID_PATTERN = /^[A-Za-z0-9_-]{8,40}$/;

export function newId(): string {
  return randomBytes(9).toString("base64url");
}

/** Guards against path-like input reaching the database layer. */
export function isValidId(value: string): boolean {
  return ID_PATTERN.test(value);
}

/** Firebase uids (and dev-login uids) are used as profile document ids. */
export function isValidUid(value: string): boolean {
  return /^[A-Za-z0-9:_-]{1,128}$/.test(value);
}

export function newSecret(): string {
  return randomBytes(24).toString("base64url");
}

export function hashSecret(secret: string): string {
  return createHash("sha256").update(secret).digest("hex");
}

export function secretMatches(secret: string, expectedHash: string): boolean {
  const actual = Buffer.from(hashSecret(secret), "hex");
  const expected = Buffer.from(expectedHash, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
