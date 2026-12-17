"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { api, ApiError } from "@/lib/api-client";
import { useT } from "@/lib/i18n/client";

/**
 * Bookmark toggle for a list page. Signed-in visitors save the list to their account, signed-out
 * visitors are pointed to the login page, and the list owner sees nothing.
 */
export function SaveListButton({ listId, ownerId }: { listId: string; ownerId: string }) {
  const { user, loading, getToken } = useAuth();
  const { t } = useT();
  const pathname = usePathname();
  const [saved, setSaved] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const uid = user?.uid;
  const isOwner = uid === ownerId;

  useEffect(() => {
    if (!uid || isOwner) return;
    let cancelled = false;
    (async () => {
      try {
        const data = await api<{ saved: boolean }>(`/api/saved/${listId}`, { token: await getToken() });
        if (!cancelled) setSaved(data.saved);
      } catch {
        if (!cancelled) setSaved(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [uid, isOwner, listId, getToken]);

  async function toggle() {
    const wasSaved = saved === true;
    setError(null);
    setBusy(true);
    try {
      await api(`/api/saved/${listId}`, { method: wasSaved ? "DELETE" : "PUT", token: await getToken() });
      setSaved(!wasSaved);
    } catch (e) {
      if (e instanceof ApiError && e.code === "own_list") return;
      setError(
        e instanceof ApiError && e.code === "saved_limit_reached"
          ? t("saved.limitReached")
          : t(wasSaved ? "saved.removeFailed" : "saved.saveFailed"),
      );
    } finally {
      setBusy(false);
    }
  }

  if (loading || isOwner) return null;

  if (!user) {
    return (
      <Link href={`/login?next=${encodeURIComponent(pathname)}`} className="btn-secondary">
        {t("saved.loginToSave")}
      </Link>
    );
  }

  return (
    <div className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        className={saved ? "btn-secondary" : "btn-primary"}
        aria-pressed={saved === true}
        disabled={saved === null || busy}
        onClick={() => void toggle()}
      >
        {saved ? t("saved.savedState") : t("saved.save")}
      </button>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
