"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { api } from "@/lib/api-client";

/** The answer per user, so the menu and the account page ask only once per visit. */
const answers = new Map<string, Promise<boolean>>();

/** True for special users while the "Andet" section is locked. When it is open to everyone, the footer links to it instead. */
export function useOtherAccess(): boolean {
  const { user, getToken } = useAuth();
  const [allowedUid, setAllowedUid] = useState<string | null>(null);
  const uid = user?.uid ?? null;

  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    let answer = answers.get(uid);
    if (!answer) {
      answer = getToken()
        .then((token) => api<{ ownerOnly: boolean }>("/api/other", { token }))
        .then(({ ownerOnly }) => ownerOnly)
        // Everyone else gets a 404, which simply means no link.
        .catch(() => false);
      answers.set(uid, answer);
    }
    void answer.then((allowed) => {
      if (!cancelled && allowed) setAllowedUid(uid);
    });
    return () => {
      cancelled = true;
    };
  }, [uid, getToken]);

  return uid !== null && allowedUid === uid;
}
