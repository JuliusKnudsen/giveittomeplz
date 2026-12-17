import type { Metadata } from "next";
import { QrCode } from "@/components/qr-code";
import { formatMoney } from "@/lib/format";
import { formatMonth, summarizeFunding } from "@/lib/funding-view";
import { getT } from "@/lib/i18n/server";
import { configuredLink } from "@/lib/server/config-links";
import { getFunding } from "@/lib/server/funding";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("support.meta.title"), description: t("support.meta.description") };
}

export default async function SupportPage() {
  const { t, rich, locale } = await getT();
  const funding = await getFunding();
  const summary = summarizeFunding(funding);
  const mobilePay = configuredLink("MOBILEPAY_BOX_URL");
  const otherLink = configuredLink("DONATION_URL");
  const otherLabel = process.env.DONATION_LABEL?.slice(0, 40) || t("support.give.defaultLabel");
  const repo = configuredLink("REPO_URL");
  const hasData = summary.kind !== "hidden";
  const months = funding.months.filter((m) => (m.cost ?? 0) > 0 || m.tips > 0);

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <header className="space-y-3">
        <h1 className="text-3xl font-bold tracking-tight">{t("support.title")}</h1>
        <p className="text-stone-700">{rich("support.intro", { free: <strong>{t("support.introFree")}</strong> })}</p>
        <p className="text-sm text-stone-500">{t("support.voluntary")}</p>
      </header>

      <section className="card space-y-4" aria-labelledby="give">
        <h2 id="give" className="text-xl font-semibold">
          {t("support.give.title")}
        </h2>
        {mobilePay && (
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
            <QrCode value={mobilePay} label={t("support.give.qrLabel")} />
            <div className="space-y-2">
              <p className="text-sm text-stone-700">{t("support.give.scan")}</p>
              <a href={mobilePay} target="_blank" rel="noreferrer noopener" className="btn-primary">
                {t("support.give.mobilePay")}
              </a>
            </div>
          </div>
        )}
        {otherLink && (
          <a href={otherLink} target="_blank" rel="noreferrer noopener" className="btn-secondary">
            {otherLabel}
          </a>
        )}
        {!mobilePay && !otherLink && <p className="text-sm text-stone-600">{t("support.give.notSetUp")}</p>}
      </section>

      <section className="card space-y-4" aria-labelledby="costs">
        <h2 id="costs" className="text-xl font-semibold">
          {t("support.costs.title")}
        </h2>
        {hasData ? (
          <>
            <p className="text-stone-700">
              {rich("support.costs.summary", {
                cost: <strong>{formatMoney(funding.totalCost ?? 0, funding.costCurrency, locale)}</strong>,
                tips: <strong>{formatMoney(funding.totalTips, "DKK", locale)}</strong>,
              })}
              {summary.kind === "short" && (
                <> {t("support.costs.short", { amount: formatMoney(summary.difference, "DKK", locale) })}</>
              )}
              {summary.kind === "covered" && <> {t("support.costs.covered")}</>}
            </p>
            {funding.source === "demo" && (
              <p className="rounded-lg bg-amber-100 px-3 py-2 text-sm text-amber-900">{t("support.costs.demo")}</p>
            )}
            {months.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-stone-200 text-left text-stone-500">
                      <th className="py-2 pr-4 font-medium">{t("support.costs.month")}</th>
                      <th className="py-2 pr-4 text-right font-medium">{t("support.costs.running")}</th>
                      <th className="py-2 text-right font-medium">{t("support.costs.tips")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {months.map((m) => (
                      <tr key={m.month} className="border-b border-stone-100">
                        <td className="py-2 pr-4 capitalize">{formatMonth(m.month, locale)}</td>
                        <td className="py-2 pr-4 text-right tabular-nums">
                          {formatMoney(m.cost ?? 0, funding.costCurrency, locale)}
                        </td>
                        <td className="py-2 text-right tabular-nums">{formatMoney(m.tips, "DKK", locale)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        ) : (
          <p className="text-sm text-stone-600">{t("support.costs.noData")}</p>
        )}
        <p className="text-xs text-stone-500">{t("support.costs.source")}</p>
      </section>

      {repo && (
        <p className="text-sm text-stone-600">
          {rich("support.source.text", {
            link: (
              <a href={repo} target="_blank" rel="noreferrer noopener" className="underline">
                {t("support.source.link")}
              </a>
            ),
          })}
        </p>
      )}
    </div>
  );
}
