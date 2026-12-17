"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { RequireAuth } from "@/components/require-auth";
import { SavedLists } from "@/components/saved-lists";
import { api } from "@/lib/api-client";
import type { WishList } from "@/lib/domain";
import { intlLocale } from "@/lib/i18n/config";
import { useT } from "@/lib/i18n/client";
import { apiErrorMessage } from "@/components/price-tools";

function Lists() {
  const { t, locale } = useT();
  const { getToken, user } = useAuth();
  const router = useRouter();
  const [lists, setLists] = useState<WishList[] | null>(null);
  const [title, setTitle] = useState("");
  const [occasionDate, setOccasionDate] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [pending, setPending] = useState<string[] | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const pendingLists = (lists ?? []).filter((list) => pending?.includes(list.id));

  function toggle(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  function stopSelecting() {
    setSelecting(false);
    setSelected(new Set());
  }

  /** Deletes a few at a time so a long list of old lists is quick but does not flood the server. */
  async function deleteLists() {
    if (!pending) return;
    setDeleting(true);
    setError(null);
    setNotice(null);
    const queue = [...pending];
    const done = new Set<string>();
    try {
      const token = await getToken();
      await Promise.all(
        Array.from({ length: Math.min(3, queue.length) }, async () => {
          for (let id = queue.shift(); id; id = queue.shift()) {
            try {
              await api(`/api/lists/${id}`, { method: "DELETE", token });
              done.add(id);
            } catch {
              // Reported below with the count of lists that are still there.
            }
          }
        }),
      );
    } catch (e) {
      setError(apiErrorMessage(t, e));
    }

    const failed = pending.length - done.size;
    const remaining = (lists ?? []).filter((list) => !done.has(list.id));
    setLists(remaining);
    setSelected((current) => new Set([...current].filter((id) => !done.has(id))));
    setPending(null);
    setDeleting(false);
    if (failed > 0) setError(t("lists.dashboard.deleteError", { count: failed }));
    else if (done.size > 1) setNotice(t("lists.dashboard.deleted", { count: done.size }));
    if (remaining.length < 2) stopSelecting();
  }

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      try {
        const token = await getToken();
        const result = await api<{ lists: WishList[] }>("/api/lists", { token });
        if (!cancelled) setLists(result.lists);
      } catch (e) {
        if (!cancelled) setError(apiErrorMessage(t, e, "lists.dashboard.loadError"));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user, getToken, t]);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const token = await getToken();
      const { list } = await api<{ list: WishList }>("/api/lists", {
        method: "POST",
        token,
        body: { title, occasionDate },
      });
      router.push(`/dashboard/${list.id}`);
    } catch (e) {
      setError(apiErrorMessage(t, e, "lists.dashboard.createError"));
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold tracking-tight">{t("lists.dashboard.title")}</h1>

      <form onSubmit={create} className="card grid gap-3 sm:grid-cols-[1fr_12rem_auto] sm:items-end">
        <div>
          <label className="label" htmlFor="title">
            {t("lists.dashboard.newList")}
          </label>
          <input
            id="title"
            className="input"
            required
            maxLength={100}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t("lists.dashboard.titlePlaceholder")}
          />
        </div>
        <div>
          <label className="label" htmlFor="date">
            {t("lists.dashboard.dateOptional")}
          </label>
          <input id="date" type="date" className="input" value={occasionDate} onChange={(e) => setOccasionDate(e.target.value)} />
        </div>
        <button type="submit" className="btn-primary" disabled={busy}>
          {t("lists.dashboard.create")}
        </button>
      </form>

      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}

      {lists === null ? (
        <p className="text-stone-500">{t("common.loading")}</p>
      ) : lists.length === 0 ? (
        <p className="text-stone-500">{t("lists.dashboard.empty")}</p>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            {selecting ? (
              <>
                <span className="text-sm font-medium text-stone-700" aria-live="polite">
                  {t("lists.dashboard.selectedCount", { count: selected.size })}
                </span>
                <button type="button" className="btn-ghost px-3" onClick={() => setSelected(selected.size === lists.length ? new Set() : new Set(lists.map((list) => list.id)))}>
                  {selected.size === lists.length ? t("lists.dashboard.selectNone") : t("lists.dashboard.selectAll")}
                </button>
                <button type="button" className="btn-danger ml-auto" disabled={selected.size === 0} onClick={() => setPending([...selected])}>
                  {t("lists.dashboard.deleteSelected", { count: selected.size })}
                </button>
                <button type="button" className="btn-secondary" onClick={stopSelecting}>
                  {t("lists.dashboard.selectDone")}
                </button>
              </>
            ) : (
              lists.length > 1 && (
                <button type="button" className="btn-ghost ml-auto px-3" onClick={() => setSelecting(true)}>
                  {t("lists.dashboard.select")}
                </button>
              )
            )}
          </div>

          <ul className="grid gap-3 sm:grid-cols-2">
            {lists.map((list) => {
              const meta = (
                <>
                  <div className="font-semibold text-stone-900">{list.title}</div>
                  <div className="mt-1 text-sm text-stone-500">
                    {t(`lists.dashboard.visibility.${list.visibility}`)}
                    {list.occasionDate && ` · ${new Date(list.occasionDate).toLocaleDateString(intlLocale(locale))}`}
                  </div>
                </>
              );
              const checked = selected.has(list.id);
              return (
                <li key={list.id} className="relative">
                  {selecting ? (
                    <label
                      className={`card flex cursor-pointer items-start gap-3 transition hover:border-rose-300 ${checked ? "border-rose-400 bg-rose-50/60" : ""}`}
                    >
                      <input
                        type="checkbox"
                        className="mt-1 h-4 w-4 shrink-0 accent-rose-600"
                        checked={checked}
                        aria-label={t("lists.dashboard.pick", { title: list.title })}
                        onChange={() => toggle(list.id)}
                      />
                      <div className="min-w-0">{meta}</div>
                    </label>
                  ) : (
                    <>
                      <Link href={`/dashboard/${list.id}`} className="card block pr-12 transition hover:border-rose-300 hover:shadow-md">
                        {meta}
                      </Link>
                      <button
                        type="button"
                        className="absolute top-2 right-2 rounded-lg p-2 text-stone-400 transition hover:bg-red-50 hover:text-red-600 focus-visible:outline-2 focus-visible:outline-red-500"
                        aria-label={t("lists.dashboard.deleteOne", { title: list.title })}
                        title={t("lists.dashboard.deleteOne", { title: list.title })}
                        onClick={() => setPending([list.id])}
                      >
                        <TrashIcon />
                      </button>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {notice && (
        <p role="status" className="text-sm text-stone-600">
          {notice}
        </p>
      )}

      <ConfirmDialog
        open={pending !== null}
        title={pendingLists.length === 1 ? t("lists.dashboard.confirmOneTitle") : t("lists.dashboard.confirmManyTitle", { count: pendingLists.length })}
        confirmLabel={deleting ? t("lists.dashboard.confirmDeleting") : t("lists.dashboard.confirmDelete")}
        cancelLabel={t("lists.dashboard.cancel")}
        busy={deleting}
        onConfirm={() => void deleteLists()}
        onCancel={() => setPending(null)}
      >
        {pendingLists.length === 1 ? (
          <p>{t("lists.dashboard.confirmOneBody", { title: pendingLists[0].title })}</p>
        ) : (
          <>
            <p>{t("lists.dashboard.confirmManyBody")}</p>
            <ul className="list-disc space-y-0.5 pl-5 text-stone-800">
              {pendingLists.slice(0, 5).map((list) => (
                <li key={list.id} className="truncate">
                  {list.title}
                </li>
              ))}
              {pendingLists.length > 5 && <li className="list-none text-stone-500">{t("lists.dashboard.confirmMore", { count: pendingLists.length - 5 })}</li>}
            </ul>
          </>
        )}
      </ConfirmDialog>

      <SavedLists />
    </div>
  );
}

function TrashIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2m2 0-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6m5 5v6m4-6v6" />
    </svg>
  );
}

export default function DashboardPage() {
  return (
    <RequireAuth>
      <Lists />
    </RequireAuth>
  );
}
