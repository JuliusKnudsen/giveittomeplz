"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { apiErrorMessage } from "@/components/price-tools";
import { api, ApiError } from "@/lib/api-client";
import { useT } from "@/lib/i18n/client";
import { applyShoppingAction, type ShoppingAction, type ShoppingView } from "@/lib/shopping";

interface Pending {
  action: ShoppingAction;
  at: string;
}

const FAST_MS = 2_500;
const SLOW_MS = 15_000;
/** After this long without any change, the page asks less often, so a forgotten phone costs next to nothing. */
const QUIET_AFTER_MS = 10 * 60_000;

const queueKey = (id: string) => `giveittomeplz:shopping-queue:${id}`;

function readQueue(id: string): Pending[] {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(queueKey(id)) ?? "[]");
    return Array.isArray(stored) ? (stored as Pending[]) : [];
  } catch {
    return [];
  }
}

function writeQueue(id: string, queue: Pending[]) {
  try {
    if (queue.length > 0) window.localStorage.setItem(queueKey(id), JSON.stringify(queue));
    else window.localStorage.removeItem(queueKey(id));
  } catch {
    // Storage can be full or blocked; the changes are still sent while the page is open.
  }
}

/** Worth sending again later: no connection, a server hiccup or too many requests. Anything else will never succeed. */
const isTemporary = (error: unknown) => !(error instanceof ApiError) || error.status >= 500 || error.status === 429;

/**
 * A shared list that stays in step with everyone else's. Own changes show at once, wait in a queue that survives a reload,
 * and are sent in order as soon as there is a connection.
 */
export function useSharedList(id: string) {
  const { t } = useT();
  const { user, loading, getToken } = useAuth();
  const uid = user?.uid;
  const [server, setServer] = useState<ShoppingView | null>(null);
  const [pending, setPending] = useState<Pending[]>([]);
  const [missing, setMissing] = useState(false);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const queue = useRef<Pending[]>([]);
  const wake = useRef<() => void>(() => {});

  useEffect(() => {
    if (loading) return;
    let stopped = false;
    let running = false;
    let again = false;
    let version = 0;
    let lastChange = Date.now();
    let timer: ReturnType<typeof setTimeout> | undefined;
    queue.current = readQueue(id);

    const accept = (list: ShoppingView) => {
      // An answer that was overtaken by a newer one is ignored.
      if (stopped || list.version < version) return;
      if (list.version > version) lastChange = Date.now();
      version = list.version;
      setServer(list);
    };

    const sendQueue = async () => {
      while (!stopped && queue.current.length > 0) {
        const [next] = queue.current;
        try {
          const { list } = await api<{ list: ShoppingView }>(`/api/shopping/${id}`, { method: "POST", body: next.action, token: await getToken() });
          accept(list);
        } catch (e) {
          if (isTemporary(e)) throw e;
          if (!stopped) setError(apiErrorMessage(t, e));
        }
        queue.current = queue.current.filter((entry) => entry !== next);
        writeQueue(id, queue.current);
        if (!stopped) setPending(queue.current);
      }
    };

    const sync = async () => {
      if (running) {
        again = true;
        return;
      }
      running = true;
      clearTimeout(timer);
      do {
        again = false;
        try {
          await sendQueue();
          const fresh = await api<{ list: ShoppingView } | undefined>(`/api/shopping/${id}${version ? `?since=${version}` : ""}`, { token: await getToken() });
          if (fresh) accept(fresh.list);
          if (!stopped) setOffline(false);
        } catch (e) {
          if (stopped) break;
          if (e instanceof ApiError && e.status === 404) {
            setMissing(true);
            stopped = true;
          } else setOffline(true);
        }
      } while (again && !stopped);
      running = false;
      if (!stopped && document.visibilityState === "visible") {
        timer = setTimeout(() => void sync(), Date.now() - lastChange > QUIET_AFTER_MS ? SLOW_MS : FAST_MS);
      }
    };

    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      lastChange = Date.now();
      void sync();
    };
    wake.current = () => {
      lastChange = Date.now();
      void sync();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onVisible);
    void Promise.resolve().then(() => {
      if (!stopped) setPending(queue.current);
    });
    void sync();

    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onVisible);
    };
  }, [id, loading, uid, getToken, t]);

  const act = useCallback(
    (action: ShoppingAction) => {
      setError(null);
      queue.current = [...queue.current, { action, at: new Date().toISOString() }];
      writeQueue(id, queue.current);
      setPending(queue.current);
      wake.current();
    },
    [id],
  );

  const list = useMemo<ShoppingView | null>(
    () => server && { ...server, entries: pending.reduce((entries, { action, at }) => applyShoppingAction(entries, action, at), server.entries) },
    [server, pending],
  );

  return { list, missing, offline, waiting: pending.length, error, setError, act, refresh: () => wake.current() };
}
