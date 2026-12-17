"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api-client";
import { formatMoney } from "@/lib/format";
import { fundingStatusText, summarizeFunding, type FundingView } from "@/lib/funding-view";
import { useT } from "@/lib/i18n/client";

/** Slim bar at the top of every page: what the site costs to run versus what has been tipped. */
export function FundingBar() {
  const translator = useT();
  const { t, rich, locale } = translator;
  const [funding, setFunding] = useState<FundingView | null>(null);

  useEffect(() => {
    let cancelled = false;
    api<FundingView>("/api/funding")
      .then((data) => {
        if (!cancelled) setFunding(data);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const summary = summarizeFunding(funding);
  if (!funding || summary.kind === "hidden") return null;

  const cost = funding.totalCost ?? 0;
  const status = fundingStatusText(summary, translator);

  return (
    <div className="border-b border-amber-200 bg-amber-50 text-amber-950">
      <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 text-xs sm:text-sm">
        {funding.source === "demo" && (
          <span className="rounded bg-amber-200 px-1.5 py-0.5 text-[10px] font-bold tracking-wide uppercase">{t("support.bar.demo")}</span>
        )}
        <span>
          {rich("support.bar.cost", { cost: <strong>{formatMoney(cost, funding.costCurrency, locale)}</strong> })}
          {" · "}
          {rich("support.bar.tipped", { tips: <strong>{formatMoney(funding.totalTips, "DKK", locale)}</strong> })}
        </span>
        {summary.kind !== "uncomparable" && (
          <>
            <div
              role="progressbar"
              aria-label={t("support.bar.progress")}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={summary.percent}
              className="h-2 w-28 shrink-0 overflow-hidden rounded-full bg-amber-200 sm:w-40"
            >
              <div className={`h-full rounded-full ${summary.kind === "short" ? "bg-amber-500" : "bg-green-600"}`} style={{ width: `${summary.percent}%` }} />
            </div>
            <span className="font-medium">{summary.percent}% · {status}</span>
          </>
        )}
        <Link href="/support" className="ml-auto font-medium underline underline-offset-2 hover:no-underline">
          {t("support.bar.link")}
        </Link>
      </div>
    </div>
  );
}
