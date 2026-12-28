"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { api } from "@/lib/api-client";
import type { PageAccess } from "@/lib/features";

const NOTHING: PageAccess = { songs: false, shopping: false, todo: false, admin: false };

/** The answer per user, so the menu and the account page ask only once per visit. */
const answers = new Map<string, Promise<PageAccess>>();
const listeners = new Set<() => void>();

/** Asks again, so the menu follows along when the owner switches a page on or off. */
export function refreshOtherAccess() {
  answers.clear();
  for (const listener of listeners) listener();
}

/** Which hidden pages the signed-in user has. */
export function useOtherAccess(): PageAccess {
  const { user, getToken } = useAuth();
  const [access, setAccess] = useState<{ uid: string; value: PageAccess } | null>(null);
  const uid = user?.uid ?? null;

  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    const ask = () => {
      let answer = answers.get(uid);
      if (!answer) {
        answer = getToken()
          .then((token) => api<PageAccess>("/api/other", { token }))
          // Everyone else gets a 404, which simply means no links.
          .catch(() => NOTHING);
        answers.set(uid, answer);
      }
      void answer.then((value) => {
        if (!cancelled) setAccess({ uid, value });
      });
    };
    ask();
    listeners.add(ask);
    return () => {
      cancelled = true;
      listeners.delete(ask);
    };
  }, [uid, getToken]);

  return access && access.uid === uid ? access.value : NOTHING;
}
