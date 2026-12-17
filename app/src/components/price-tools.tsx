"use client";

import { useState } from "react";
import { api, ApiError } from "@/lib/api-client";
import { formatPrice } from "@/lib/format";
import { useT } from "@/lib/i18n/client";
import type { MessageKey } from "@/lib/i18n/messages";
import type { Translator } from "@/lib/i18n/translate";
import { useCapabilities } from "@/lib/use-capabilities";
import { useAuth } from "./auth-provider";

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

interface LinkInfo {
  title: string | null;
  imageUrl: string | null;
  price: number | null;
  currency: string | null;
  store: string;
}

/** Fills title, image and price from the product page. */
export function LinkLookupButton({
  url,
  onFound,
}: {
  url: string;
  onFound: (info: LinkInfo) => void;
}) {
  const { t, locale } = useT();
  const { getToken } = useAuth();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  async function run() {
    setBusy(true);
    setMessage(null);
    try {
      const { info } = await api<{ info: LinkInfo }>("/api/lookup/link", { method: "POST", body: { url }, token: await getToken() });
      onFound(info);
      if (info.price !== null) setMessage({ kind: "ok", text: t("lists.lookup.found", { price: formatPrice(info.price, locale), store: info.store }) });
      else if (info.currency) setMessage({ kind: "ok", text: t("lists.lookup.otherCurrency", { currency: info.currency }) });
      else setMessage({ kind: "ok", text: t("lists.lookup.noPrice") });
    } catch (e) {
      setMessage({ kind: "error", text: apiErrorMessage(t, e, "lists.lookup.failed") });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-1">
      <button type="button" className="btn-secondary" disabled={busy || !url.trim()} onClick={() => void run()}>
        {busy ? t("lists.lookup.fetching") : t("lists.lookup.fetch")}
      </button>

      {message && (
        <p role={message.kind === "error" ? "alert" : "status"} className={`text-sm ${message.kind === "error" ? "text-red-700" : "text-stone-600"}`}>
          {message.text}
        </p>
      )}
    </div>
  );
}

interface Offer {
  store: string;
  price: number;
  url: string | null;
}

interface CheapestResponse {
  offers: Offer[];
  searchSuggestionsHtml: string | null;
  sources: { title: string; url: string }[];
}

/**
 * AI price search (Gemini with Google Search). Results live only in this component: Google's terms forbid
 * storing them, so they are never saved. The owner chooses whether to copy a price into the form.
 */
export function CheapestPanel({
  title,
  url,
  onUsePrice,
}: {
  title: string;
  url: string;
  onUsePrice: (price: number) => void;
}) {
  const { t, rich, locale } = useT();
  const capabilities = useCapabilities();
  const { getToken } = useAuth();
  const [open, setOpen] = useState(false);
  const [adult, setAdult] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<CheapestResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!capabilities?.cheapest) return null;

  async function search() {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      setResult(
        await api<CheapestResponse>("/api/lookup/cheapest", {
          method: "POST",
          body: { title, url: url || null, confirmAdult: adult },
          token: await getToken(),
        }),
      );
    } catch (e) {
      setError(apiErrorMessage(t, e, "lists.cheapest.failed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3 rounded-xl border border-stone-200 bg-stone-50 p-3">
      <button type="button" className="btn-secondary" aria-expanded={open} onClick={() => setOpen(!open)}>
        {t("lists.cheapest.open")}
      </button>

      {open && (
        <div className="space-y-3 text-sm">
          <p className="text-stone-600">{rich("lists.cheapest.intro", { strong: <strong>{t("lists.cheapest.suggestion")}</strong> })}</p>
          <label className="flex items-start gap-2 text-stone-700">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-rose-600" checked={adult} onChange={(e) => setAdult(e.target.checked)} />
            <span>{t("lists.cheapest.adult")}</span>
          </label>
          <button type="button" className="btn-primary" disabled={busy || !adult || !title.trim()} onClick={() => void search()}>
            {busy ? t("lists.cheapest.searching") : t("lists.cheapest.search")}
          </button>
          {!title.trim() && <p className="text-stone-500">{t("lists.cheapest.needTitle")}</p>}
          {error && (
            <p role="alert" className="text-red-700">
              {error}
            </p>
          )}

          {result && (
            <div className="space-y-3">
              {result.offers.length === 0 ? (
                <p className="text-stone-600">{t("lists.cheapest.none")}</p>
              ) : (
                <ul className="space-y-2">
                  {result.offers.map((offer) => (
                    <li key={`${offer.store}-${offer.price}`} className="flex items-center justify-between gap-3 rounded-lg border border-stone-200 bg-white px-3 py-2">
                      <div className="min-w-0">
                        <div className="font-medium text-stone-900">{formatPrice(offer.price, locale)}</div>
                        <div className="truncate text-stone-500">
                          {offer.url ? (
                            <a href={offer.url} target="_blank" rel="noreferrer noopener nofollow" className="underline">
                              {offer.store}
                            </a>
                          ) : (
                            offer.store
                          )}
                        </div>
                      </div>
                      <button type="button" className="btn-secondary shrink-0" onClick={() => onUsePrice(offer.price)}>
                        {t("lists.cheapest.usePrice")}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {result.sources.length > 0 && (
                <p className="text-xs text-stone-500">
                  {t("lists.cheapest.sources")}{" "}
                  {result.sources.map((source, index) => (
                    <span key={source.url}>
                      {index > 0 && ", "}
                      <a href={source.url} target="_blank" rel="noreferrer noopener nofollow" className="underline">
                        {source.title}
                      </a>
                    </span>
                  ))}
                </p>
              )}
              {result.searchSuggestionsHtml && (
                // Google requires its search suggestions to be shown with the results. The sandbox stops the snippet running scripts.
                <iframe
                  title={t("lists.cheapest.suggestionsTitle")}
                  sandbox="allow-popups allow-popups-to-escape-sandbox"
                  srcDoc={result.searchSuggestionsHtml}
                  className="h-20 w-full rounded-lg border border-stone-200 bg-white"
                />
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
