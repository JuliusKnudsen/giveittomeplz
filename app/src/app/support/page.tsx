import type { Metadata } from "next";
import { QrCode } from "@/components/qr-code";
import { formatMoney } from "@/lib/format";
import { summarizeFunding } from "@/lib/funding-view";
import { configuredLink } from "@/lib/server/config-links";
import { getFunding } from "@/lib/server/funding";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Støt siden",
  description: "GiveItToMePlz er gratis og open source. Her kan du se, hvad det koster at drive, og give et bidrag.",
};

const monthLabel = (month: string) =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString("da-DK", { month: "short", year: "numeric", timeZone: "UTC" });

export default async function SupportPage() {
  const funding = await getFunding();
  const summary = summarizeFunding(funding);
  const mobilePay = configuredLink("MOBILEPAY_BOX_URL");
  const otherLink = configuredLink("DONATION_URL");
  const otherLabel = process.env.DONATION_LABEL?.slice(0, 40) || "Giv et bidrag";
  const repo = configuredLink("REPO_URL");
  const hasData = summary.kind !== "hidden";
  const months = funding.months.filter((m) => (m.cost ?? 0) > 0 || m.tips > 0);

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <header className="space-y-3">
        <h1 className="text-3xl font-bold tracking-tight">Støt siden 💛</h1>
        <p className="text-stone-700">
          GiveItToMePlz er <strong>gratis og open source</strong>. Der er ingen reklamer og ingen betalte placeringer, og dine
          data og ønsker bliver aldrig solgt eller givet videre. Det skal der blive ved med at være. Serveren og databasen hos
          Google koster dog penge at drive. Hvis du har lyst, kan du give et lille bidrag, så siden kan blive ved med at være
          reklamefri.
        </p>
        <p className="text-sm text-stone-500">
          Det er helt frivilligt. Du får ingen ekstra funktioner ved at give, og alle kan bruge siden på lige fod.
        </p>
      </header>

      <section className="card space-y-4" aria-labelledby="give">
        <h2 id="give" className="text-xl font-semibold">
          Giv et bidrag
        </h2>
        {mobilePay && (
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
            <QrCode value={mobilePay} label="QR-kode til MobilePay" />
            <div className="space-y-2">
              <p className="text-sm text-stone-700">Scan koden med MobilePay, eller åbn linket på din telefon.</p>
              <a href={mobilePay} target="_blank" rel="noreferrer noopener" className="btn-primary">
                Giv via MobilePay
              </a>
            </div>
          </div>
        )}
        {otherLink && (
          <a href={otherLink} target="_blank" rel="noreferrer noopener" className="btn-secondary">
            {otherLabel}
          </a>
        )}
        {!mobilePay && !otherLink && (
          <p className="text-sm text-stone-600">Betalingsmuligheden er ikke sat op endnu. Kom tilbage lidt senere.</p>
        )}
      </section>

      <section className="card space-y-4" aria-labelledby="costs">
        <h2 id="costs" className="text-xl font-semibold">
          Hvad koster det, og er det dækket?
        </h2>
        {hasData ? (
          <>
            <p className="text-stone-700">
              De seneste 12 måneder har siden kostet{" "}
              <strong>{formatMoney(funding.totalCost ?? 0, funding.costCurrency)}</strong> at drive, og der er givet{" "}
              <strong>{formatMoney(funding.totalTips, "DKK")}</strong> i støtte.
              {summary.kind === "short" && <> Der mangler {formatMoney(summary.difference, "DKK")} for at dække driften.</>}
              {summary.kind === "covered" && <> Driften er dækket.</>}
            </p>
            {funding.source === "demo" && (
              <p className="rounded-lg bg-amber-100 px-3 py-2 text-sm text-amber-900">Demo-tal: kun til lokal visning, ikke rigtige tal.</p>
            )}
            {months.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-stone-200 text-left text-stone-500">
                      <th className="py-2 pr-4 font-medium">Måned</th>
                      <th className="py-2 pr-4 text-right font-medium">Drift</th>
                      <th className="py-2 text-right font-medium">Støtte</th>
                    </tr>
                  </thead>
                  <tbody>
                    {months.map((m) => (
                      <tr key={m.month} className="border-b border-stone-100">
                        <td className="py-2 pr-4 capitalize">{monthLabel(m.month)}</td>
                        <td className="py-2 pr-4 text-right tabular-nums">{formatMoney(m.cost ?? 0, funding.costCurrency)}</td>
                        <td className="py-2 text-right tabular-nums">{formatMoney(m.tips, "DKK")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        ) : (
          <p className="text-sm text-stone-600">
            Tallene vises her, når siden er i drift, og Google Clouds fakturering er koblet til. Vi viser aldrig opfundne tal.
          </p>
        )}
        <p className="text-xs text-stone-500">
          Driftsomkostningerne hentes direkte fra Google Cloud-faktureringen (før moms, efter evt. rabatter). Støtten er det beløb, ejeren
          har modtaget og indtastet for hver måned.
        </p>
      </section>

      {repo && (
        <p className="text-sm text-stone-600">
          Du kan også hjælpe ved at kigge i{" "}
          <a href={repo} target="_blank" rel="noreferrer noopener" className="underline">
            kildekoden
          </a>
          .
        </p>
      )}
    </div>
  );
}
