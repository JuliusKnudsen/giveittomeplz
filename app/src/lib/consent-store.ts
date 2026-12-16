"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { CONSENT_KEY, parseConsent, serializeConsent, type Consent } from "./consent";

const CHANGE_EVENT = "giveittomeplz:consent-changed";
const OPEN_EVENT = "giveittomeplz:consent-open";
const SERVER = "__server__";

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(CHANGE_EVENT, callback);
  };
}

const readRaw = () => {
  try {
    return window.localStorage.getItem(CONSENT_KEY) ?? "";
  } catch {
    // Storage blocked (private mode, strict settings): treat as undecided and never run statistics.
    return "";
  }
};

export function saveConsent(analytics: boolean) {
  try {
    window.localStorage.setItem(CONSENT_KEY, serializeConsent(analytics));
  } catch {
    // Without storage the choice cannot be remembered, so statistics simply stay off.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** Lets the footer link reopen the banner. */
export function openConsentSettings() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

export function onConsentSettingsOpen(callback: () => void) {
  window.addEventListener(OPEN_EVENT, callback);
  return () => window.removeEventListener(OPEN_EVENT, callback);
}

/** `ready` is false on the server and during hydration, so the banner never flashes for people who already chose. */
export function useConsent(): { ready: boolean; consent: Consent | null; save: (analytics: boolean) => void } {
  const raw = useSyncExternalStore(subscribe, readRaw, () => SERVER);
  const consent = useMemo(() => (raw === SERVER ? null : parseConsent(raw)), [raw]);
  const save = useCallback((analytics: boolean) => saveConsent(analytics), []);
  return { ready: raw !== SERVER, consent, save };
}
