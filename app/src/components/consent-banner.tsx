"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { onConsentSettingsOpen, openConsentSettings, useConsent } from "@/lib/consent-store";
import { analyticsConfigured } from "@/lib/firebase-client";

/** Asks for permission to measure visits. Accepting and declining are equally easy and look the same. */
export function ConsentBanner() {
  const { ready, consent, save } = useConsent();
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
            Må vi måle, hvor mange der besøger siden?
          </p>
          <p className="mt-1">
            Hvis du siger ja, bruger vi Google Analytics til anonyme besøgstal med cookies. Det bruges kun til at forstå, hvordan
            siden bruges, aldrig til reklamer, og vi sælger ikke dine data. Siden virker præcis lige godt, hvis du siger nej.{" "}
            <Link href="/privacy" className="underline">
              Læs mere
            </Link>
            .
          </p>
          {consent && (
            <p className="mt-1 text-xs text-stone-500">Dit nuværende valg: {consent.analytics ? "statistik er slået til" : "statistik er slået fra"}.</p>
          )}
        </div>
        <div className="flex shrink-0 gap-2">
          <button type="button" className="btn-secondary" onClick={() => choose(false)}>
            Kun nødvendige
          </button>
          <button type="button" className="btn-secondary" onClick={() => choose(true)}>
            Tillad statistik
          </button>
        </div>
      </div>
    </div>
  );
}

/** Footer link to change the choice later. Shown only when statistics exist at all. */
export function ConsentSettingsLink() {
  if (!analyticsConfigured) return null;
  return (
    <>
      {" · "}
      <button type="button" onClick={openConsentSettings} className="underline underline-offset-2 hover:text-stone-800">
        Cookie-indstillinger
      </button>
    </>
  );
}
