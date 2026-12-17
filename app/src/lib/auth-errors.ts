import type { MessageKey } from "@/lib/i18n/messages";
import type { Translator } from "@/lib/i18n/translate";

/** Firebase Auth error codes that need special handling in the UI. */
export const MFA_REQUIRED = "auth/multi-factor-auth-required";

export function authErrorCode(error: unknown): string {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" ? code : "";
}

export function isMfaRequired(error: unknown): boolean {
  return authErrorCode(error) === MFA_REQUIRED;
}

/** Errors the user caused by backing out. They are not worth showing. */
export function isCancelled(error: unknown): boolean {
  const code = authErrorCode(error);
  return code.includes("popup-closed") || code.includes("cancelled-popup-request");
}

const MESSAGES: [match: string, key: MessageKey][] = [
  ["invalid-credential", "auth.error.invalidCredential"],
  ["wrong-password", "auth.error.invalidCredential"],
  ["user-not-found", "auth.error.invalidCredential"],
  ["email-already-in-use", "auth.error.emailInUse"],
  ["weak-password", "auth.error.weakPassword"],
  ["account-exists-with-different-credential", "auth.error.differentCredential"],
  ["popup-blocked", "auth.error.popupBlocked"],
  ["operation-not-allowed", "auth.error.operationNotAllowed"],
  ["invalid-verification-code", "auth.error.invalidCode"],
  ["code-expired", "auth.error.codeExpired"],
  ["unverified-email", "auth.error.unverifiedEmail"],
  ["requires-recent-login", "auth.error.recentLogin"],
  ["second-factor-already-in-use", "auth.error.factorInUse"],
  ["maximum-second-factor-count-exceeded", "auth.error.maxFactors"],
  ["too-many-requests", "auth.error.tooManyRequests"],
  ["network-request-failed", "auth.error.network"],
];

/** Translated message for a Firebase Auth error; `fallback` (already translated) is used for unknown codes. */
export function authErrorMessage(t: Translator["t"], error: unknown, fallback?: string): string {
  const code = authErrorCode(error);
  const key = MESSAGES.find(([match]) => code.includes(match))?.[1];
  return key ? t(key) : (fallback ?? t("auth.error.default"));
}

/** TOTP codes are exactly 6 digits; users often paste them with a space in the middle. */
export function normalizeTotpCode(input: string): string | null {
  const digits = input.replace(/\s+/g, "");
  return /^\d{6}$/.test(digits) ? digits : null;
}
