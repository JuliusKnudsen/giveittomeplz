"use client";

import type { PriceInfo } from "@/lib/domain";
import { formatDate, formatPrice } from "@/lib/format";
import { useT } from "@/lib/i18n/client";

/** A price, marked as an estimate when it was read automatically from a shop's page. */
export function PriceLabel({ price, priceInfo }: { price: number | null; priceInfo: PriceInfo | null }) {
  const { t, locale } = useT();
  if (price === null) return null;
  const automatic = priceInfo?.source === "link";
  const checked = priceInfo?.checkedAt ? formatDate(priceInfo.checkedAt.slice(0, 10), locale) : null;

  return (
    <span title={automatic && checked ? t("lists.price.checkedTitle", { date: checked }) : undefined}>
      {automatic && `${t("lists.price.approx")} `}
      {formatPrice(price, locale)}
      {automatic && priceInfo?.store && (
        <span className="text-stone-400"> · {t("lists.price.fromStore", { store: priceInfo.store })}</span>
      )}
    </span>
  );
}
