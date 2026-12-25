"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { api } from "@/lib/api-client";
import { formatMoney, formatPrice } from "@/lib/format";
import { useT } from "@/lib/i18n/client";
import {
  bestSaving,
  compareKey,
  isAmazonDe,
  isGoogleRedirect,
  readableLink,
  replacementLink,
  savingVersus,
  shouldCompare,
  suspiciouslyLow,
} from "@/lib/price-compare";
import { lookupTarget } from "@/lib/price-mode";
import { useCapabilities } from "@/lib/use-capabilities";
import { useAuth } from "./auth-provider";
import { apiErrorMessage } from "./price-tools";

export interface Offer {
  store: string;
  price: number;
  url: string | null;
  original: { amount: number; currency: string } | null;
  shipping: "free" | "included" | "extra" | "unknown";
  shippingCost: number | null;
  seenOn: string | null;
  verifyUrl: string | null;
}

/** What the owner chose to take over from an offer. `link` is null when only the price is used. */
export interface OfferUse {
  offer: Offer;
  link: string | null;
  /** True when the offer had no link worth saving, so the owner was never asked. */
  noLink: boolean;
}

interface CompareResponse {
  offers: Offer[];
  searchSuggestionsHtml: string | null;
  sources: { title: string; url: string }[];
}

const ADULT_KEY = "giveittomeplz:ai-adult";
const ADULT_EVENT = "giveittomeplz:ai-adult-changed";

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(ADULT_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(ADULT_EVENT, callback);
  };
}

function readAdult(): boolean {
  try {
    return window.localStorage.getItem(ADULT_KEY) === "1";
  } catch {
    return false;
  }
}

function confirmAdult() {
  try {
    window.localStorage.setItem(ADULT_KEY, "1");
  } catch {
    // Without storage the question is simply asked again next time.
  }
  window.dispatchEvent(new Event(ADULT_EVENT));
}

/** Shows exactly what will change before a wish is moved to another shop. */
function SwitchQuestion({
  offer,
  link,
  currentUrl,
  currentPrice,
  onAnswer,
  onCancel,
}: {
  offer: Offer;
  link: string;
  currentUrl: string;
  currentPrice: number | null;
  onAnswer: (link: string | null) => void;
  onCancel: () => void;
}) {
  const { t, locale } = useT();
  const oldLink = currentUrl.trim();
  const rows = [
    {
      name: t("lists.switch.price"),
      from: currentPrice === null ? t("lists.switch.empty") : formatPrice(currentPrice, locale),
      to: `${offer.original ? `${t("lists.price.approx")} ` : ""}${formatPrice(offer.price, locale)}`,
    },
    {
      name: t("lists.switch.link"),
      from: oldLink ? readableLink(oldLink) : t("lists.switch.empty"),
      to: (
        <a href={link} target="_blank" rel="noreferrer noopener nofollow" className="underline">
          {readableLink(link)}
        </a>
      ),
    },
  ];

  return (
    <div role="group" aria-label={t("lists.switch.title", { store: offer.store })} className="basis-full space-y-3 rounded-lg border border-rose-200 bg-rose-50 p-3">
      <p className="font-medium text-stone-900">{t("lists.switch.title", { store: offer.store })}</p>
      <dl className="space-y-2 text-sm">
        {rows.map((row) => (
          <div key={row.name}>
            <dt className="text-xs font-medium text-stone-500">{row.name}</dt>
            <dd className="break-all text-stone-500">
              {t("lists.switch.from")} {row.from}
            </dd>
            <dd className="break-all font-medium text-stone-900">
              {t("lists.switch.to")} {row.to}
            </dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-primary" autoFocus onClick={() => onAnswer(link)}>
          {t("lists.switch.both")}
        </button>
        <button type="button" className="btn-secondary" onClick={() => onAnswer(null)}>
          {t("lists.switch.priceOnly")}
        </button>
        <button type="button" className="btn-ghost" onClick={onCancel}>
          {t("lists.switch.cancel")}
        </button>
      </div>
    </div>
  );
}

/**
 * Price comparison on demand: when the owner presses the button, AI (Gemini with Google Search) looks for the same
 * product in other shops, always including amazon.de. It never starts by itself: every search costs money, and the
 * privacy page says it happens when you press it. Results live only in this component, because Google's terms forbid
 * storing them. The owner decides whether to use one offer: its price, and its link if they say so.
 */
export function PriceCompare({
  title,
  url,
  currentPrice,
  autoStart = false,
  onUse,
}: {
  title: string;
  url: string;
  currentPrice: number | null;
  /** True when the owner already pressed a "check the price" button elsewhere, so the search starts at once. */
  autoStart?: boolean;
  onUse: (use: OfferUse) => void;
}) {
  const { t, locale } = useT();
  const capabilities = useCapabilities();
  const { getToken } = useAuth();
  const adult = useSyncExternalStore(subscribe, readAdult, () => false);
  const [state, setState] = useState<{ key: string; busy: boolean; result: CompareResponse | null; error: string | null } | null>(null);
  const [askAdult, setAskAdult] = useState(autoStart);
  // The offer being taken over; `link` is undefined while the shop's own address is being found.
  const [picked, setPicked] = useState<{ offer: Offer; link?: string } | null>(null);
  const lastKey = useRef<string | null>(null);

  const key = compareKey(title, lookupTarget(url));
  const enabled = Boolean(capabilities?.cheapest) && adult;

  const run = useCallback(
    async (searchKey: string) => {
      lastKey.current = searchKey;
      setPicked(null);
      setState({ key: searchKey, busy: true, result: null, error: null });
      try {
        const result = await api<CompareResponse>("/api/lookup/cheapest", {
          method: "POST",
          body: { title, url: lookupTarget(url), confirmAdult: true },
          token: await getToken(),
        });
        // A newer search (the link changed meanwhile) owns the display.
        if (lastKey.current === searchKey) setState({ key: searchKey, busy: false, result, error: null });
      } catch (e) {
        if (lastKey.current === searchKey) setState({ key: searchKey, busy: false, result: null, error: apiErrorMessage(t, e, "lists.cheapest.failed") });
      }
    },
    [title, url, getToken, t],
  );

  useEffect(() => {
    // Only the first search can start this way, however often the title or link changes afterwards.
    if (!autoStart || !enabled || !key || lastKey.current !== null) return;
    const timer = setTimeout(() => void run(key), 0);
    return () => clearTimeout(timer);
  }, [autoStart, enabled, key, run]);

  async function pick(offer: Offer) {
    setPicked({ offer });
    let target = offer.url;
    if (target && isGoogleRedirect(target)) {
      try {
        target = (await api<{ url: string | null }>("/api/lookup/offer-link", { method: "POST", body: { url: target }, token: await getToken() })).url;
      } catch {
        target = null;
      }
    }
    const link = replacementLink(target, url, offer.seenOn);
    if (link) return setPicked({ offer, link });
    setPicked(null);
    // Already the wish's own link: nothing was missing, so there is nothing to explain.
    const sameLink = target !== null && url.trim() !== "" && replacementLink(target, null, offer.seenOn) !== null;
    onUse({ offer, link: null, noLink: !sameLink });
  }

  function finish(link: string | null) {
    if (!picked) return;
    onUse({ offer: picked.offer, link, noLink: false });
    setPicked(null);
  }

  if (!capabilities?.cheapest) return null;

  if (askAdult && !adult && key) {
    return (
      <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-stone-200 bg-stone-50 p-3 text-sm text-stone-700">
        <input type="checkbox" className="mt-0.5 h-4 w-4 accent-rose-600" checked={false} onChange={() => { confirmAdult(); void run(key); }} />
        <span>
          {t("lists.compare.enable")}
          <span className="block text-xs text-stone-500">{t("lists.compare.enableHint")}</span>
        </span>
      </label>
    );
  }

  if (state?.busy) {
    return (
      <p role="status" className="flex items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 p-3 text-sm text-stone-600">
        <span aria-hidden className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-stone-300 border-t-rose-600 motion-reduce:animate-none" />
        {t("lists.compare.searching")}
      </p>
    );
  }

  const result = key ? (state?.result ?? null) : null;
  const canSearch = Boolean(state?.error) || !state || shouldCompare(key, state.key);
  const button = canSearch && (
    <div className="space-y-1">
      {state?.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
      <button type="button" className="btn-secondary" disabled={!key} onClick={() => (adult && key ? void run(key) : setAskAdult(true))}>
        {t(result ? "lists.compare.again" : "lists.compare.button")}
      </button>
      {!result && <p className="text-xs text-stone-500">{t(key ? "lists.compare.buttonHint" : "lists.compare.needTitle")}</p>}
    </div>
  );
  if (!result) return button;

  const amazon = result.offers.find(isAmazonDe);
  const best = bestSaving(result.offers, currentPrice);

  return (
    <div className="space-y-3 rounded-xl border border-stone-200 bg-stone-50 p-3 text-sm">
      <p className={`font-medium ${best ? "text-green-800" : "text-stone-800"}`}>
        {best
          ? t("lists.compare.cheaper", { saving: formatPrice(best.saving, locale), store: best.offer.store })
          : result.offers.length === 0
            ? t("lists.compare.none")
            : t(currentPrice === null ? "lists.compare.found" : "lists.compare.noCheaper")}
      </p>

      {result.offers.length > 0 && (
        <ul className="space-y-2">
          {result.offers.map((offer) => {
            const saving = savingVersus(currentPrice, offer.price);
            return (
              <li key={`${offer.store}-${offer.price}`} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-stone-200 bg-white px-3 py-2">
                <div className="min-w-0 flex-1 basis-44">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-medium text-stone-900">
                    <span>
                      {offer.original && `${t("lists.price.approx")} `}
                      {formatPrice(offer.price, locale)}
                    </span>
                    {saving !== null && !suspiciouslyLow(currentPrice, offer.price) && (
                      <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">
                        {t("lists.compare.saves", { saving: formatPrice(saving, locale) })}
                      </span>
                    )}
                    {suspiciouslyLow(currentPrice, offer.price) && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900">{t("lists.compare.suspicious")}</span>
                    )}
                    {offer.original && (
                      <span className="text-xs font-normal text-stone-500">
                        {t(isAmazonDe(offer) && offer.original.currency === "EUR" ? "lists.compare.originalAmazon" : "lists.compare.original", { amount: formatMoney(offer.original.amount, offer.original.currency, locale, 2) })}
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                    <span
                      className={`rounded-full border px-2 py-0.5 ${
                        offer.shipping === "unknown" ? "border-stone-200 text-stone-500" : "border-sky-200 bg-sky-50 text-sky-800"
                      }`}
                    >
                      {offer.shipping === "extra" && offer.shippingCost !== null
                        ? t("lists.compare.shipExtraCost", { cost: formatPrice(offer.shippingCost, locale) })
                        : t(`lists.compare.ship.${offer.shipping}`)}
                    </span>
                    {offer.seenOn && <span className="text-stone-500">{t(isAmazonDe(offer) ? "lists.compare.seenOnAmazon" : "lists.compare.seenOn", { site: offer.seenOn })}</span>}
                  </div>
                  <div className="truncate text-stone-500">
                    {offer.url ? (
                      <a href={offer.url} target="_blank" rel="noreferrer noopener nofollow" className="underline">
                        {offer.store}
                      </a>
                    ) : (
                      offer.store
                    )}
                    {offer.verifyUrl && (
                      <>
                        {" · "}
                        <a href={offer.verifyUrl} target="_blank" rel="noreferrer noopener nofollow" className="font-medium text-rose-700 underline">
                          {t("lists.compare.openAmazon")}
                        </a>
                      </>
                    )}
                  </div>
                </div>
                <button type="button" className="btn-secondary shrink-0" disabled={picked !== null} onClick={() => void pick(offer)}>
                  {t(picked?.offer === offer && !picked.link ? "lists.compare.useBusy" : "lists.compare.use")}
                </button>
                {picked?.offer === offer && picked.link && (
                  <SwitchQuestion offer={offer} link={picked.link} currentUrl={url} currentPrice={currentPrice} onAnswer={finish} onCancel={() => setPicked(null)} />
                )}
              </li>
            );
          })}
        </ul>
      )}

      {result.offers.length > 0 && !amazon && <p className="text-xs text-stone-500">{t("lists.compare.noAmazon")}</p>}
      <p className="text-xs text-stone-500">{t("lists.compare.disclaimer")}</p>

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
      {button}
    </div>
  );
}
