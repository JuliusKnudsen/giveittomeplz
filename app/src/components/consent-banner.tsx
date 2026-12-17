"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { onConsentSettingsOpen, openConsentSettings, useConsent } from "@/lib/consent-store";
import { analyticsConfigured } from "@/lib/firebase-client";
import { useT } from "@/lib/i18n/client";

/** Asks for permission to measure visits. Accepting and declining are equally easy and look the same. */
export function ConsentBanner() {
  const { ready, consent, save } = useConsent();
  const { t } = useT();
  const [reopened, setReopened] = useState(false);

  useEffect(() => onConsentSettingsOpen(() => setReopened(true)), []);

  if (!analyticsConfigured || !ready || (consent && !reopened)) return null;

  const choose = (analytics: boolean) => {
    save(analytics);
    setReopened(false);
  };

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-labelledby="consent-title"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-stone-200 bg-white p-4 shadow-[0_-8px_30px_rgba(0,0,0,0.08)]"
    >
      <div className="mx-auto flex max-w-4xl flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex-1 text-sm text-stone-700">
          <p id="consent-title" className="font-semibold text-stone-900">
            {t("common.consent.title")}
          </p>
          <p className="mt-1">
            {t("common.consent.body")}{" "}
            <Link href="/privacy" className="underline">
              {t("common.consent.more")}
            </Link>
            .
          </p>
          {consent && (
            <p className="mt-1 text-xs text-stone-500">
              {t("common.consent.current", {
                choice: t(consent.analytics ? "common.consent.currentOn" : "common.consent.currentOff"),
              })}
            </p>
          )}
        </div>
        <div className="flex shrink-0 gap-2">
          <button type="button" className="btn-secondary" onClick={() => choose(false)}>
            {t("common.consent.necessary")}
          </button>
          <button type="button" className="btn-secondary" onClick={() => choose(true)}>
            {t("common.consent.allow")}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Footer link to change the choice later. Shown only when statistics exist at all. */
export function ConsentSettingsLink() {
  const { t } = useT();
  if (!analyticsConfigured) return null;
  return (
    <>
      {" · "}
      <button type="button" onClick={openConsentSettings} className="underline underline-offset-2 hover:text-stone-800">
        {t("common.footer.cookieSettings")}
      </button>
    </>
  );
}
