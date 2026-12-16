import type { PriceInfo } from "@/lib/domain";
import { formatDate, formatPrice } from "@/lib/format";

/** A price, marked as an estimate when it was read automatically from a shop's page. */
export function PriceLabel({ price, priceInfo }: { price: number | null; priceInfo: PriceInfo | null }) {
  if (price === null) return null;
  const automatic = priceInfo?.source === "link";
  const checked = priceInfo?.checkedAt ? formatDate(priceInfo.checkedAt.slice(0, 10)) : null;

  return (
    <span title={automatic && checked ? `Prisen blev læst fra butikkens side ${checked}` : undefined}>
      {automatic && "ca. "}
      {formatPrice(price)}
      {automatic && priceInfo?.store && <span className="text-stone-400"> · fra {priceInfo.store}</span>}
    </span>
  );
}
