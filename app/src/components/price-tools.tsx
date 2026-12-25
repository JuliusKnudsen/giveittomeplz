"use client";

import { ApiError } from "@/lib/api-client";
import type { MessageKey } from "@/lib/i18n/messages";
import type { Translator } from "@/lib/i18n/translate";

const KNOWN_ERROR_CODES = [
  "invalid_input",
  "unauthorized",
  "not_found",
  "rate_limited",
  "too_large",
  "not_configured",
  "daily_limit",
  "search_failed",
  "unsafe_url",
  "fetch_failed",
] as const;
type KnownErrorCode = (typeof KNOWN_ERROR_CODES)[number];

const isKnownErrorCode = (code: string): code is KnownErrorCode => (KNOWN_ERROR_CODES as readonly string[]).includes(code);

/** Translates an API error by its code; anything unrecognised falls back to the given message. */
export function apiErrorMessage(t: Translator["t"], error: unknown, fallback: MessageKey = "common.genericError"): string {
  if (error instanceof ApiError && isKnownErrorCode(error.code)) return t(`lists.error.${error.code}`);
  return t(fallback);
}

export interface LinkInfo {
  title: string | null;
  imageUrl: string | null;
  price: number | null;
  priceSource: "link" | "ai" | null;
  currency: string | null;
  store: string;
  /** The shop does not let us read its pages (Amazon). */
  unreadable: boolean;
  /** A better link to use instead of the pasted one, or null. */
  url: string | null;
}
