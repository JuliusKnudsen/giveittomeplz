"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { api } from "@/lib/api-client";

export interface OtherAccess {
  /** Show the way into "Andet" in the menu: it is locked, and this user may enter. When it is open to everyone, the footer links to it. */
  songs: boolean;
  /** A special user, who also has a private todo list. */
  special: boolean;
}

const NOTHING: OtherAccess = { songs: false, special: false };

/** The answer per user, so the menu and the account page ask only once per visit. */
const answers = new Map<string, Promise<OtherAccess>>();

/** Which hidden pages the signed-in user has. */
export function useOtherAccess(): OtherAccess {
  const { user, getToken } = useAuth();
  const [access, setAccess] = useState<{ uid: string; value: OtherAccess } | null>(null);
  const uid = user?.uid ?? null;

  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    let answer = answers.get(uid);
    if (!answer) {
      answer = getToken()
        .then((token) => api<{ ownerOnly: boolean; special: boolean }>("/api/other", { token }))
        .then(({ ownerOnly, special }) => ({ songs: ownerOnly, special }))
        // Everyone else gets a 404, which simply means no link.
        .catch(() => NOTHING);
      answers.set(uid, answer);
    }
    void answer.then((value) => {
      if (!cancelled) setAccess({ uid, value });
    });
    return () => {
      cancelled = true;
    };
  }, [uid, getToken]);

  return access && access.uid === uid ? access.value : NOTHING;
}
