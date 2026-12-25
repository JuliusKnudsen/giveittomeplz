"use client";

import { useEffect, useRef, useState } from "react";
import { amazonTitle, cleanProductUrl, isAmazonLink, isAmazonShortLink } from "@/lib/amazon";
import type { OwnerWish, SiteCheck } from "@/lib/domain";
import { api, ApiError } from "@/lib/api-client";
import { formatPrice } from "@/lib/format";
import { useT } from "@/lib/i18n/client";
import {
  formPriceSource,
  initialPriceMode,
  LOOKUP_DEBOUNCE_MS,
  lookupTarget,
  mayApplyLookupPrice,
  modeAfterPriceInput,
  savedPriceSource,
  shouldStartLookup,
  type PriceMode,
  type PriceSource,
} from "@/lib/price-mode";
import { useAuth } from "./auth-provider";
import { PriceSourceNote } from "./price-label";
import { apiErrorMessage, type LinkInfo } from "./price-tools";
import { PriceCompare } from "./price-compare";
import { SiteBadge } from "./site-badge";

export interface WishFormValues {
  title: string;
  url: string;
  imageUrl: string;
  price: number | null;
  note: string;
  priority: "normal" | "high";
  autoPrice: boolean;
}

type LinkStatus = { state: "idle" | "loading" } | { state: "done"; message: string | null } | { state: "error"; message: string };
type CheckStatus = { state: "idle" | "loading" | "failed" } | { state: "done"; check: SiteCheck };

function initialAutoSource(initial?: OwnerWish): PriceSource | null {
  const source = initial?.autoPrice ? savedPriceSource(initial.price, initial.priceInfo) : null;
  return source && source.kind !== "manual" ? source : null;
}

export function WishForm({
  initial,
  submitLabel,
  comparePrices = false,
  onSubmit,
  onCancel,
}: {
  initial?: OwnerWish;
  submitLabel: string;
  /** Start the price comparison as soon as the form opens (the owner asked for it on the saved wish). */
  comparePrices?: boolean;
  onSubmit: (values: WishFormValues) => Promise<void>;
  onCancel?: () => void;
}) {
  const { t, locale } = useT();
  const { getToken } = useAuth();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [url, setUrl] = useState(initial?.url ?? "");
  const [imageUrl, setImageUrl] = useState(initial?.imageUrl ?? "");
  const [price, setPrice] = useState(initial?.price?.toString() ?? "");
  const [note, setNote] = useState(initial?.note ?? "");
  const [extraWanted, setExtraWanted] = useState(initial?.priority === "high");
  const [mode, setMode] = useState<PriceMode>(initialPriceMode(initial));
  const [autoSource, setAutoSource] = useState<PriceSource | null>(initialAutoSource(initial));
  const [linkStatus, setLinkStatus] = useState<LinkStatus>({ state: "idle" });
  const [checkStatus, setCheckStatus] = useState<CheckStatus>(
    initial?.siteCheck ? { state: "done", check: initial.siteCheck } : { state: "idle" },
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // A new key after each added wish clears the previous product's comparison.
  const [compareRound, setCompareRound] = useState(0);

  // Refs let slow responses see the current mode and link instead of the ones they were started with.
  const modeRef = useRef(mode);
  const initialTarget = lookupTarget(initial?.url ?? "");
  const currentTarget = useRef<string | null>(initialTarget);
  const lookedUp = useRef<string | null>(initialTarget);
  const checked = useRef<string | null>(initial?.siteCheck ? initialTarget : null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  function changeMode(next: PriceMode) {
    modeRef.current = next;
    setMode(next);
  }

  /** Reads title, image and price from the link. The price only lands in the field if the owner has not vetoed it. */
  async function lookupLink(target: string, takeOver = false) {
    lookedUp.current = target;
    setLinkStatus({ state: "loading" });
    try {
      const { info } = await api<{ info: LinkInfo }>("/api/lookup/link", { method: "POST", body: { url: target }, token: await getToken() });
      if (currentTarget.current !== target) return;
      if (info.url && info.url !== target) replaceUrl(info.url);
      if (info.title) setTitle((current) => (current.trim() ? current : (info.title ?? current)));
      if (info.imageUrl) setImageUrl((current) => (current.trim() ? current : (info.imageUrl ?? current)));

      let message: string | null = null;
      if (info.price !== null && (takeOver || mayApplyLookupPrice(modeRef.current, info.price))) {
        changeMode("auto");
        setPrice(String(info.price));
        setAutoSource({ kind: info.priceSource ?? "link", store: info.store });
      } else if (info.price !== null) {
        message = t("lists.lookup.keptOwn", { price: formatPrice(info.price, locale), store: info.store });
      } else {
        // An automatic price belongs to the previous link, so it must not linger when the new page has none.
        if (modeRef.current === "auto") {
          setPrice("");
          setAutoSource(null);
        }
        message = info.unreadable
          ? t("lists.lookup.amazon")
          : info.currency
          ? t("lists.lookup.otherCurrency", { currency: info.currency })
          : t(takeOver ? "lists.lookup.noPriceManual" : "lists.lookup.noPrice");
      }
      setLinkStatus({ state: "done", message });
    } catch (e) {
      if (currentTarget.current !== target) return;
      lookedUp.current = null;
      setLinkStatus({ state: "error", message: apiErrorMessage(t, e, "lists.lookup.failed") });
    }
  }

  async function checkSite(target: string) {
    checked.current = target;
    setCheckStatus({ state: "loading" });
    try {
      const { check } = await api<{ check: SiteCheck }>("/api/lookup/site-check", { method: "POST", body: { url: target }, token: await getToken() });
      if (currentTarget.current === target) setCheckStatus({ state: "done", check });
    } catch (e) {
      if (currentTarget.current !== target) return;
      // An unusable link is already reported by the price lookup.
      setCheckStatus(e instanceof ApiError && e.code === "unsafe_url" ? { state: "idle" } : { state: "failed" });
    }
  }

  /** Swaps in a cleaner link to the same product, which needs no new price lookup. */
  function replaceUrl(value: string) {
    setUrl(value);
    currentTarget.current = value;
    lookedUp.current = value;
    void checkSite(value);
  }

  function startLookups(value: string) {
    const complete = lookupTarget(value);
    const target = complete && cleanProductUrl(complete);
    if (target && target !== complete) {
      const name = amazonTitle(value);
      if (name) setTitle((current) => (current.trim() ? current : name));
      setUrl(target);
      currentTarget.current = target;
    }
    if (shouldStartLookup(target, lookedUp.current)) void lookupLink(target);
    // A share link is swapped for the product link first, and the shop is checked then.
    if (shouldStartLookup(target, checked.current) && !isAmazonShortLink(target)) void checkSite(target);
  }

  function changeUrl(value: string) {
    setUrl(value);
    clearTimeout(timer.current);
    const target = lookupTarget(value);
    currentTarget.current = target;
    if (target === null) {
      lookedUp.current = null;
      checked.current = null;
      setLinkStatus({ state: "idle" });
      setCheckStatus({ state: "idle" });
      return;
    }
    timer.current = setTimeout(() => startLookups(value), LOOKUP_DEBOUNCE_MS);
  }

  function blurUrl() {
    clearTimeout(timer.current);
    startLookups(url);
  }

  function changePrice(value: string) {
    setPrice(value);
    changeMode(modeAfterPriceInput(value));
    if (value.trim() === "") setAutoSource(null);
  }

  function useAutomaticPrice() {
    const target = lookupTarget(url);
    if (target) void lookupLink(target, true);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    clearTimeout(timer.current);
    setBusy(true);
    setError(null);
    try {
      await onSubmit({
        title,
        url,
        imageUrl,
        price: price === "" ? null : Number(price),
        note,
        priority: extraWanted ? "high" : "normal",
        autoPrice: mode === "auto" && url.trim() !== "",
      });
      if (!initial) {
        setTitle("");
        setUrl("");
        setImageUrl("");
        setPrice("");
        setNote("");
        setExtraWanted(false);
        changeMode("auto");
        setAutoSource(null);
        setLinkStatus({ state: "idle" });
        setCheckStatus({ state: "idle" });
        currentTarget.current = null;
        lookedUp.current = null;
        checked.current = null;
        setCompareRound((round) => round + 1);
      }
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : t("lists.wish.saveError"));
    } finally {
      setBusy(false);
    }
  }

  const priceSource = formPriceSource(price, mode, autoSource);
  const hasLink = url.trim() !== "";

  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label className="label" htmlFor="wish-title">
          {t("lists.wish.title")}
        </label>
        <input id="wish-title" className="input" required maxLength={150} value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div>
        <label className="label" htmlFor="wish-url">
          {t("lists.wish.url")}
        </label>
        <input
          id="wish-url"
          type="url"
          className="input"
          value={url}
          onChange={(e) => changeUrl(e.target.value)}
          onBlur={blurUrl}
          placeholder="https://…"
        />
        <div className="mt-1 space-y-1 text-xs">
          {linkStatus.state === "loading" && (
            <p role="status" className="text-stone-500">
              {t("lists.lookup.fetching")}
            </p>
          )}
          {linkStatus.state === "done" && linkStatus.message && (
            <p role="status" className="text-stone-600">
              {linkStatus.message}
            </p>
          )}
          {linkStatus.state === "error" && (
            <p role="alert" className="text-red-700">
              {linkStatus.message}
            </p>
          )}
          {checkStatus.state === "loading" && (
            <p role="status" className="text-stone-500">
              {t("trust.checking")}
            </p>
          )}
          {checkStatus.state === "failed" && <p className="text-stone-500">{t("trust.unavailable")}</p>}
          {checkStatus.state === "done" && hasLink && <SiteBadge check={checkStatus.check} />}
        </div>
      </div>
      <div>
        <label className="label" htmlFor="wish-image">
          {t("lists.wish.image")}
        </label>
        <input id="wish-image" type="url" className="input" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://…" />
      </div>
      <div>
        <label className="label" htmlFor="wish-price">
          {t("lists.wish.price")}
        </label>
        <input id="wish-price" type="number" min={0} step="any" className="input" value={price} onChange={(e) => changePrice(e.target.value)} />
        <div className="mt-1 text-xs">
          <PriceSourceNote source={priceSource} />
          {mode === "manual" && lookupTarget(url) && !isAmazonLink(url) && (
            <button
              type="button"
              className="mt-1 text-rose-700 underline hover:text-rose-800 disabled:opacity-60"
              disabled={linkStatus.state === "loading"}
              onClick={useAutomaticPrice}
            >
              {t("lists.wish.useAutoPrice")}
            </button>
          )}
        </div>
      </div>
      <div>
        <label className="label" htmlFor="wish-note">
          {t("lists.wish.note")}
        </label>
        <input id="wish-note" className="input" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("lists.wish.notePlaceholder")} />
      </div>
      <div className="space-y-3 sm:col-span-2">
        <PriceCompare
          key={compareRound}
          autoStart={comparePrices}
          title={title}
          url={url}
          currentPrice={price === "" ? null : Number(price)}
          onUsePrice={(value) => {
            setPrice(String(value));
            // A price you chose yourself should not be overwritten by an automatic lookup.
            changeMode("manual");
          }}
        />
      </div>
      <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900 sm:col-span-2">
        <input
          type="checkbox"
          className="h-4 w-4 accent-amber-500"
          checked={extraWanted}
          onChange={(e) => setExtraWanted(e.target.checked)}
        />
        <span>{t("lists.wish.extra")}</span>
      </label>
      <div className="flex items-center gap-2 sm:col-span-2">
        <button type="submit" className="btn-primary" disabled={busy}>
          {submitLabel}
        </button>
        {onCancel && (
          <button type="button" className="btn-ghost" onClick={onCancel}>
            {t("lists.wish.cancel")}
          </button>
        )}
        {error && (
          <span role="alert" className="text-sm text-red-700">
            {error}
          </span>
        )}
      </div>
    </form>
  );
}
