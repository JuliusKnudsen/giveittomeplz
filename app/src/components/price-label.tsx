"use client";

import type { PriceInfo } from "@/lib/domain";
import { formatDate, formatPrice } from "@/lib/format";
import { useT } from "@/lib/i18n/client";
import { priceSourceKey, savedPriceSource, type PriceSource } from "@/lib/price-mode";

/** Muted line that tells where a price came from. */
export function PriceSourceNote({ source }: { source: PriceSource | null }) {
  const { t } = useT();
  if (!source) return null;
  return <span className="block text-xs text-stone-400">{t(priceSourceKey(source), { store: source.store ?? "" })}</span>;
}

/** A price with a note on its origin, marked as an estimate when it was read automatically from a shop's page. */
export function PriceLabel({ price, priceInfo }: { price: number | null; priceInfo: PriceInfo | null }) {
  const { t, locale } = useT();
  if (price === null) return null;
  const source = savedPriceSource(price, priceInfo);
  const automatic = source !== null && source.kind !== "manual";
  const checked = priceInfo?.checkedAt ? formatDate(priceInfo.checkedAt.slice(0, 10), locale) : null;

  return (
    <span className="block">
      <span title={automatic && checked ? t("lists.price.checkedTitle", { date: checked }) : undefined}>
        {automatic && `${t("lists.price.approx")} `}
        {formatPrice(price, locale)}
      </span>
      <PriceSourceNote source={source} />
    </span>
  );
}
