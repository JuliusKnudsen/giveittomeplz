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

const MESSAGES: [match: string, message: string][] = [
  ["invalid-credential", "Forkert e-mail eller adgangskode."],
  ["wrong-password", "Forkert e-mail eller adgangskode."],
  ["user-not-found", "Forkert e-mail eller adgangskode."],
  ["email-already-in-use", "Der findes allerede en bruger med den e-mail."],
  ["weak-password", "Adgangskoden skal være mindst 6 tegn."],
  [
    "account-exists-with-different-credential",
    "Der findes allerede en bruger med den e-mail via en anden loginmetode. Log ind med den metode i stedet.",
  ],
  ["popup-blocked", "Din browser blokerede login-vinduet. Tillad pop-ups og prøv igen."],
  ["operation-not-allowed", "Den loginmetode er ikke slået til endnu."],
  ["invalid-verification-code", "Koden er forkert eller udløbet. Prøv igen med den nyeste kode."],
  ["code-expired", "Koden er udløbet. Prøv igen med den nyeste kode."],
  ["unverified-email", "Bekræft din e-mail først (vi har sendt et link), og log så ind igen."],
  ["requires-recent-login", "Af sikkerhedsgrunde skal du logge ud og ind igen, før du kan ændre det her."],
  ["second-factor-already-in-use", "Den authenticator-app er allerede tilknyttet din konto."],
  ["maximum-second-factor-count-exceeded", "Du har allerede tilknyttet det maksimale antal authenticator-apps."],
  ["too-many-requests", "For mange forsøg. Vent lidt og prøv igen."],
  ["network-request-failed", "Netværksfejl. Tjek din forbindelse og prøv igen."],
];

export function authErrorMessage(error: unknown, fallback = "Kunne ikke logge ind. Prøv igen."): string {
  const code = authErrorCode(error);
  return MESSAGES.find(([match]) => code.includes(match))?.[1] ?? fallback;
}

/** TOTP codes are exactly 6 digits; users often paste them with a space in the middle. */
export function normalizeTotpCode(input: string): string | null {
  const digits = input.replace(/\s+/g, "");
  return /^\d{6}$/.test(digits) ? digits : null;
}
