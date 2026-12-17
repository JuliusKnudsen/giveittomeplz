"use client";

import { useT } from "@/lib/i18n/client";

export function StarBadge() {
  const { t } = useT();
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900">
      {t("visitor.star.badge")}
    </span>
  );
}
