"use client";

import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";
import { useT } from "@/lib/i18n/client";

/** Everyone who gets this link can use the list, without a user. */
export function ShareList({ title }: { title: string }) {
  const { t } = useT();
  const [copied, setCopied] = useState(false);
  const url = window.location.origin + window.location.pathname;
  const canShare = typeof navigator.share === "function";

  async function copy() {
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="card flex flex-col gap-4 sm:flex-row sm:items-center">
      <div className="self-center rounded-xl border border-stone-200 bg-white p-2">
        <QRCodeSVG value={url} size={128} />
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        <p className="text-sm text-stone-600">{t("shopping.share.help")}</p>
        <input readOnly aria-label={t("shopping.share.link")} className="input" value={url} onFocus={(event) => event.currentTarget.select()} />
        <div className="flex flex-wrap gap-2">
          {canShare && (
            <button type="button" className="btn-primary" onClick={() => void navigator.share({ title, url }).catch(() => undefined)}>
              {t("shopping.share.send")}
            </button>
          )}
          <button type="button" className={canShare ? "btn-secondary" : "btn-primary"} onClick={() => void copy()}>
            {copied ? t("shopping.share.copied") : t("shopping.share.copy")}
          </button>
        </div>
      </div>
    </div>
  );
}
