"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { refreshOtherAccess } from "@/components/other/use-other-access";
import { apiErrorMessage } from "@/components/price-tools";
import { api, ApiError } from "@/lib/api-client";
import { FEATURES, type AdminUser, type Feature } from "@/lib/features";
import { useT } from "@/lib/i18n/client";

interface Control {
  features: Record<Feature, boolean>;
  /** Null when the accounts could not be read. */
  special: AdminUser[] | null;
}

/** The owner's page. The server decides who that is; everyone else sees a missing page. */
export function ControlPanel() {
  const { t } = useT();
  const { user, getToken } = useAuth();
  const uid = user?.uid;
  const [control, setControl] = useState<Control | null>(null);
  const [missing, setMissing] = useState(false);
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<{ users: AdminUser[]; more: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => api<Control>("/api/admin/control", { token: await getToken() }), [getToken]);

  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    load()
      .then((result) => {
        if (!cancelled) setControl(result);
      })
      .catch((e) => {
        if (cancelled) return;
        if (e instanceof ApiError && e.status === 404) setMissing(true);
        else setError(apiErrorMessage(t, e));
      });
    return () => {
      cancelled = true;
    };
  }, [uid, load, t]);

  if (missing) return <p className="card text-center text-stone-700">{t("admin.notFound")}</p>;

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (e) {
      setError(e instanceof ApiError && e.code === "users_unavailable" ? e.message : apiErrorMessage(t, e));
    } finally {
      setBusy(false);
    }
  }

  const toggle = (feature: Feature, on: boolean) =>
    run(async () => {
      const { features } = await api<{ features: Control["features"] }>("/api/admin/control", { method: "PUT", body: { feature, on }, token: await getToken() });
      setControl((current) => current && { ...current, features });
      refreshOtherAccess();
    });

  const search = () => run(async () => setFound(await api("/api/admin/users", { method: "POST", body: { query }, token: await getToken() })));

  const setSpecial = (person: AdminUser, special: boolean) =>
    run(async () => {
      await api(`/api/admin/users/${encodeURIComponent(person.uid)}`, { method: "PUT", body: { special }, token: await getToken() });
      setFound((current) => current && { ...current, users: current.users.map((entry) => (entry.uid === person.uid ? { ...entry, special } : entry)) });
      setControl(await load());
    });

  const people = (users: AdminUser[]) => (
    <ul className="divide-y divide-stone-200">
      {users.map((person) => (
        <li key={person.uid} className="flex flex-wrap items-center gap-2 py-3">
          <div className="min-w-0 flex-1 basis-56">
            <p className="font-medium break-words text-stone-900">{person.name ?? person.email ?? person.uid}</p>
            {person.name && person.email && <p className="text-sm break-words text-stone-600">{person.email}</p>}
            {person.email && !person.confirmed && <p className="text-sm text-amber-700">{t("admin.unconfirmed")}</p>}
          </div>
          {person.fixed ? (
            <span className="text-sm text-stone-500">{person.uid === uid ? t("admin.you") : t("admin.fixed")}</span>
          ) : (
            <button
              type="button"
              className={person.special ? "btn-secondary" : "btn-primary"}
              disabled={busy}
              aria-label={t(person.special ? "admin.removeOne" : "admin.makeOne", { name: person.name ?? person.email ?? person.uid })}
              onClick={() => void setSpecial(person, !person.special)}
            >
              {t(person.special ? "admin.remove" : "admin.make")}
            </button>
          )}
        </li>
      ))}
    </ul>
  );

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header className="space-y-1">
        <h1 className="text-3xl font-bold tracking-tight">{t("admin.title")}</h1>
        <p className="text-stone-600">{t("admin.intro")}</p>
      </header>

      {error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      )}
      {!control && !error && <p className="text-stone-500">{t("common.loading")}</p>}

      {control && (
        <>
          <section className="card space-y-2">
            <h2 className="text-lg font-semibold">{t("admin.pages")}</h2>
            <p className="text-sm text-stone-600">{t("admin.pagesHelp")}</p>
            <ul className="divide-y divide-stone-200">
              {FEATURES.map((feature) => {
                const on = control.features[feature];
                return (
                  <li key={feature} className="flex items-center gap-3 py-3">
                    <span className="flex-1 font-medium text-stone-900">{t(`admin.page.${feature}`)}</span>
                    <span aria-hidden="true" className="text-sm text-stone-500">
                      {t(on ? "admin.on" : "admin.off")}
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={on}
                      aria-label={t(`admin.page.${feature}`)}
                      disabled={busy}
                      className={`relative h-7 w-12 shrink-0 rounded-full transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500 ${on ? "bg-green-600" : "bg-stone-300"}`}
                      onClick={() => void toggle(feature, !on)}
                    >
                      <span aria-hidden="true" className={`absolute top-1 left-1 h-5 w-5 rounded-full bg-white shadow transition ${on ? "translate-x-5" : ""}`} />
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="card space-y-2">
            <h2 className="text-lg font-semibold">{t("admin.special")}</h2>
            <p className="text-sm text-stone-600">{t("admin.specialHelp")}</p>
            {control.special ? people(control.special) : <p className="text-sm text-red-700">{t("admin.usersFailed")}</p>}
          </section>

          <section className="card space-y-3">
            <h2 className="text-lg font-semibold">{t("admin.find")}</h2>
            <form
              role="search"
              onSubmit={(event) => {
                event.preventDefault();
                void search();
              }}
            >
              <label className="label" htmlFor="user-search">
                {t("admin.search")}
              </label>
              <div className="flex gap-2">
                <input id="user-search" type="search" autoComplete="off" maxLength={200} className="input h-11 text-base" value={query} onChange={(event) => setQuery(event.target.value)} />
                <button type="submit" className="btn-primary h-11" disabled={busy}>
                  {query.trim() ? t("admin.searchButton") : t("admin.showAll")}
                </button>
              </div>
            </form>
            {found && (found.users.length > 0 ? people(found.users) : <p className="text-sm text-stone-600">{t("admin.nobody")}</p>)}
            {found?.more && <p className="text-sm text-stone-600">{t("admin.more", { count: found.users.length })}</p>}
          </section>

          <p>
            <Link href="/admin/funding" className="text-sm text-stone-600 underline underline-offset-2 hover:text-stone-900">
              {t("support.admin.title")}
            </Link>
          </p>
        </>
      )}
    </div>
  );
}
