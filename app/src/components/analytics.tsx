"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { isSecretPath } from "@/lib/shopping";
import { analyticsCookieNames, cookieDomains } from "@/lib/consent";
import { useConsent } from "@/lib/consent-store";
import { analyticsConfigured, clientApp } from "@/lib/firebase-client";

type AnalyticsModule = typeof import("firebase/analytics");
type AnalyticsInstance = ReturnType<AnalyticsModule["getAnalytics"]>;

let instance: AnalyticsInstance | null = null;

/**
 * The address of a shared shopping or todo list can be the key to it, and Google Analytics records addresses. So nothing is measured in a
 * page load that has shown one. Links to and from these lists load the page afresh, which resets this.
 */
let secretAddressSeen = false;

function deleteAnalyticsCookies() {
  for (const name of analyticsCookieNames(document.cookie)) {
    for (const domain of [undefined, ...cookieDomains(window.location.hostname)]) {
      const scope = domain ? `; domain=${domain}` : "";
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${scope}`;
    }
  }
}

/**
 * Loads Google Analytics only after the visitor accepted statistics, and switches it off and removes
 * its cookies when they decline or withdraw. Without a decision, no analytics code is even downloaded.
 */
export function Analytics() {
  const { ready, consent } = useConsent();
  const secretAddress = isSecretPath(usePathname());
  const allowed = ready && consent?.analytics === true;

  useEffect(() => {
    if (!analyticsConfigured || !ready) return;
    // The login page carries the address of the page to go back to.
    if (secretAddress || isSecretPath(new URLSearchParams(window.location.search).get("next") ?? "")) secretAddressSeen = true;
    let cancelled = false;

    (async () => {
      if (!allowed) {
        if (instance) {
          const { setAnalyticsCollectionEnabled } = await import("firebase/analytics");
          setAnalyticsCollectionEnabled(instance, false);
        }
        deleteAnalyticsCookies();
        return;
      }

      if (secretAddressSeen) return;
      const analytics = await import("firebase/analytics");
      if (cancelled || !(await analytics.isSupported())) return;
      if (!instance) {
        // No advertising features: no Google signals and no ad personalisation.
        instance = analytics.initializeAnalytics(clientApp(), {
          config: { allow_google_signals: false, allow_ad_personalization_signals: false },
        });
      }
      analytics.setAnalyticsCollectionEnabled(instance, true);
    })().catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, [ready, allowed, secretAddress]);

  return null;
}
