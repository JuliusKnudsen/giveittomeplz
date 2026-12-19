"use client";

import { useId, useRef } from "react";
import type { SiteCheck, SiteFact, SiteLevel } from "@/lib/domain";
import { formatDate } from "@/lib/format";
import { useT } from "@/lib/i18n/client";
import type { MessageKey } from "@/lib/i18n/messages";

const LEVEL_KEY: Record<SiteLevel, MessageKey> = {
  good: "trust.level.good",
  caution: "trust.level.caution",
  bad: "trust.level.bad",
};

const LEVEL_STYLE: Record<SiteLevel, { pill: string; icon: string }> = {
  good: { pill: "border-green-200 bg-green-50 text-green-800 hover:bg-green-100", icon: "✓" },
  caution: { pill: "border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100", icon: "!" },
  bad: { pill: "border-red-200 bg-red-50 text-red-800 hover:bg-red-100", icon: "✕" },
};

const TONE: Record<SiteFact["tone"], { icon: string; className: string }> = {
  good: { icon: "✓", className: "text-green-700" },
  bad: { icon: "✕", className: "text-red-700" },
  neutral: { icon: "•", className: "text-stone-400" },
};

/** Traffic-light pill for the automatic shop check. Clicking it opens the full assessment. */
export function SiteBadge({ check }: { check: SiteCheck }) {
  const { t, locale } = useT();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const style = LEVEL_STYLE[check.level];
  const level = t(LEVEL_KEY[check.level]);
  // Only called "AI" when the AI actually wrote the summary; without a Gemini key the check is automatic but not AI.
  const prefix = t(check.summary ? "trust.badge.prefixAi" : "trust.badge.prefixAuto");

  // Facts whose translation does not exist (yet) are hidden rather than shown as a raw key.
  const facts = check.facts.flatMap((fact) => {
    const key = `trust.fact.${fact.key}`;
    const text = t(key as MessageKey, fact.params);
    return text === key ? [] : [{ fact, text }];
  });
  const summary = check.summary?.[locale] ?? null;

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={t("trust.badge.label", { prefix, level })}
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${style.pill}`}
        onClick={() => dialogRef.current?.showModal()}
      >
        <span aria-hidden="true" className="font-bold">
          {style.icon}
        </span>
        {prefix} – {level}
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        className="m-auto w-[min(32rem,calc(100%-2rem))] rounded-2xl border border-stone-200 bg-white p-0 text-stone-800 shadow-xl backdrop:bg-stone-900/40"
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <div className="max-h-[85vh] space-y-4 overflow-y-auto p-5">
          <div className="space-y-2">
            <h2 id={titleId} className="text-lg font-semibold text-stone-900">
              {t("trust.title")}
            </h2>
            <p className="text-sm text-stone-600">{t("trust.shop", { host: check.host })}</p>
            <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${style.pill}`}>
              <span aria-hidden="true" className="font-bold">
                {style.icon}
              </span>
              {prefix} – {level}
            </span>
          </div>

          {facts.length > 0 && (
            <section>
              <h3 className="mb-2 text-sm font-semibold text-stone-900">{t("trust.factsHeading")}</h3>
              <ul className="space-y-1.5 text-sm">
                {facts.map(({ fact, text }, index) => (
                  <li key={`${fact.key}-${index}`} className="flex gap-2">
                    <span aria-hidden="true" className={`w-4 shrink-0 text-center font-bold ${TONE[fact.tone].className}`}>
                      {TONE[fact.tone].icon}
                    </span>
                    <span>{text}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {summary && (
            <section>
              <h3 className="mb-1 text-sm font-semibold text-stone-900">{t("trust.summaryHeading")}</h3>
              <p className="text-sm">{summary}</p>
              <p className="mt-1 text-xs text-stone-500">{t("trust.aiNote")}</p>
            </section>
          )}

          <section className="text-sm">
            <a
              href={`https://www.trustpilot.com/review/${encodeURIComponent(check.host)}`}
              target="_blank"
              rel="noreferrer noopener nofollow"
              className="font-medium text-rose-700 underline"
            >
              {t("trust.reviewsLink")}
            </a>
            <p className="mt-0.5 text-xs text-stone-500">{t("trust.reviewsNote")}</p>
          </section>

          <p className="text-xs text-stone-500">{t("trust.checkedAt", { date: formatDate(check.checkedAt.slice(0, 10), locale) })}</p>
          <p className="rounded-lg bg-stone-50 p-3 text-xs text-stone-600">{t("trust.disclaimer")}</p>

          <div className="flex justify-end">
            <button type="button" className="btn-secondary" onClick={() => dialogRef.current?.close()}>
              {t("trust.close")}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
