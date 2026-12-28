"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { apiErrorMessage } from "@/components/price-tools";
import { api, ApiError } from "@/lib/api-client";
import { useT } from "@/lib/i18n/client";
import { listPath, MAX_SHOPPING_TITLE, type ListKind, type ShoppingSummary } from "@/lib/shopping";
import { TEMPLATE_IDS, type TemplateId } from "@/lib/shopping-templates";
import { openPage } from "./open-page";
import { useListWords } from "./words";

/** A person's shopping lists or todo lists. */
export function ListOverview({ kind }: { kind: ListKind }) {
  const open = (id: string) => openPage(listPath(kind, id));
  const word = useListWords(kind);
  const { t, locale } = useT();
  const { user, getToken } = useAuth();
  const uid = user?.uid;
  const [lists, setLists] = useState<ShoppingSummary[] | null>(null);
  const [canCreate, setCanCreate] = useState(false);
  const [missing, setMissing] = useState(false);
  const [title, setTitle] = useState("");
  const [template, setTemplate] = useState<TemplateId>(kind === "todo" ? "empty" : "weekly");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    getToken()
      .then((token) => api<{ lists: ShoppingSummary[]; canCreate: boolean }>(`/api/shopping?kind=${kind}`, { token }))
      .then((result) => {
        if (cancelled) return;
        setLists(result.lists);
        setCanCreate(result.canCreate);
      })
      .catch((e) => {
        if (cancelled) return;
        if (e instanceof ApiError && e.status === 404) setMissing(true);
        else setError(apiErrorMessage(t, e));
      });
    return () => {
      cancelled = true;
    };
  }, [uid, kind, getToken, t]);

  if (missing) return <p className="card text-center text-stone-700">{t("todo.notFound")}</p>;

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { id } = await api<{ id: string }>("/api/shopping", { method: "POST", body: { kind, title, template, locale }, token: await getToken() });
      open(id);
    } catch (e) {
      setError(apiErrorMessage(t, e));
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header className="space-y-1">
        <h1 className="text-3xl font-bold tracking-tight">{word("title")}</h1>
        <p className="text-stone-600">{word("intro")}</p>
      </header>

      {lists === null ? (
        !error && <p className="text-stone-500">{t("common.loading")}</p>
      ) : (
        <ul className="space-y-2">
          {lists.map((list) => (
            <li key={list.id}>
              <button type="button" className="card flex w-full items-center gap-3 text-left hover:border-rose-300" onClick={() => open(list.id)}>
                <span className="min-w-0 flex-1 text-lg font-semibold break-words text-stone-900">{list.title}</span>
                <span className="shrink-0 text-sm text-stone-500">
                  {t("shopping.left", { count: list.open })}
                  {!list.isOwner && ` · ${t("shopping.sharedWithYou")}`}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {canCreate && (
        <form onSubmit={create} className="card space-y-3">
          <h2 className="text-lg font-semibold">{t("shopping.new")}</h2>
          <div>
            <label className="label" htmlFor="shopping-title">
              {t("shopping.name")}
            </label>
            <input
              id="shopping-title"
              required
              className="input text-base"
              maxLength={MAX_SHOPPING_TITLE}
              placeholder={word("namePlaceholder")}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </div>
          {kind === "shopping" && (
            <div>
              <label className="label" htmlFor="shopping-template">
                {t("shopping.template")}
              </label>
              <select id="shopping-template" className="input text-base" value={template} onChange={(event) => setTemplate(event.target.value as TemplateId)}>
                {TEMPLATE_IDS.map((id) => (
                  <option key={id} value={id}>
                    {t(`shopping.template.${id}`)}
                  </option>
                ))}
              </select>
            </div>
          )}
          <button type="submit" className="btn-primary" disabled={busy || lists === null}>
            {t("shopping.create")}
          </button>
        </form>
      )}

      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
