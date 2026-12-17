"use client";

import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";
import { useT } from "@/lib/i18n/client";

export function ShareBox({ listId }: { listId: string }) {
  const { t } = useT();
  const [copied, setCopied] = useState(false);
  // Built in the browser so it is always correct for the current domain.
  const url = typeof window === "undefined" ? `/l/${listId}` : `${window.location.origin}/l/${listId}`;

  async function copy() {
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="card flex flex-col gap-4 sm:flex-row sm:items-center">
      <div className="rounded-xl border border-stone-200 bg-white p-2">
        <QRCodeSVG value={url} size={112} />
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        <h2 className="font-semibold">{t("visitor.share.title")}</h2>
        <input readOnly aria-label={t("visitor.share.linkLabel")} className="input" value={url} onFocus={(e) => e.currentTarget.select()} />
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-primary" onClick={() => void copy()}>
            {copied ? t("visitor.share.copied") : t("visitor.share.copy")}
          </button>
          <a href={`/l/${listId}`} target="_blank" rel="noreferrer" className="btn-secondary">
            {t("visitor.share.viewAsGuest")}
          </a>
        </div>
      </div>
    </div>
  );
}
