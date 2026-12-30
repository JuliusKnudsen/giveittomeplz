"use client";

import { QRCodeSVG } from "qrcode.react";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { apiErrorMessage } from "@/components/price-tools";
import { api, ApiError } from "@/lib/api-client";
import { MIN_SEARCH_LENGTH } from "@/lib/domain";
import { useT } from "@/lib/i18n/client";
import { LINK_ACCESS, LIST_ROLES, type LinkAccess, type ListKind, type ListRole, type ListSharing } from "@/lib/shopping";
import { ListKeys } from "./list-keys";

/** The QR code and the link, and for the owner also what they give access to and which people were added. */
export function ShareList({ id, kind, title, isOwner }: { id: string; kind: ListKind; title: string; isOwner: boolean }) {
  const { t } = useT();
  const { getToken } = useAuth();
  const [sharing, setSharing] = useState<ListSharing | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOwner) return;
    let cancelled = false;
    getToken()
      .then((token) => api<ListSharing>(`/api/shopping/${id}/people`, { token }))
      .then((result) => {
        if (!cancelled) setSharing(result);
      })
      .catch((e) => {
        if (!cancelled) setError(apiErrorMessage(t, e));
      });
    return () => {
      cancelled = true;
    };
  }, [id, isOwner, getToken, t]);

  async function setLink(link: LinkAccess) {
    if (!sharing) return;
    setError(null);
    setSharing({ ...sharing, link });
    try {
      await api(`/api/shopping/${id}`, { method: "PATCH", body: { link }, token: await getToken() });
    } catch (e) {
      setSharing(sharing);
      setError(apiErrorMessage(t, e));
    }
  }

  return (
    <div className="card space-y-5">
      {sharing && (
        <div>
          <label className="label" htmlFor="link-access">
            {t("shopping.link")}
          </label>
          <select id="link-access" className="input text-base" value={sharing.link} onChange={(event) => void setLink(event.target.value as LinkAccess)}>
            {[...LINK_ACCESS].reverse().map((access) => (
              <option key={access} value={access}>
                {t(`shopping.link.${access}`)}
              </option>
            ))}
          </select>
        </div>
      )}
      <LinkAndCode title={title} help={sharing ? t(`shopping.link.${sharing.link}.help`) : isOwner ? null : t("shopping.link.guest")} />
      {sharing && <People id={id} sharing={sharing} onChange={setSharing} />}
      {isOwner && kind === "shopping" && <ListKeys id={id} />}
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

function LinkAndCode({ title, help }: { title: string; help: string | null }) {
  const { t } = useT();
  const [copied, setCopied] = useState(false);
  const url = window.location.origin + window.location.pathname;
  const canShare = typeof navigator.share === "function";

  async function copy() {
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
      <div role="img" aria-label={t("shopping.share.qr")} className="self-center rounded-xl border border-stone-200 bg-white p-3">
        <QRCodeSVG value={url} size={176} />
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        {help && <p className="text-sm text-stone-600">{help}</p>}
        <input readOnly aria-label={t("shopping.share.link")} className="input" value={url} onFocus={(event) => event.currentTarget.select()} />
        <div className="flex flex-wrap gap-2">
          {canShare && (
            <button type="button" className="btn-primary" onClick={() => void navigator.share({ title, url }).catch(() => undefined)}>
              {t("shopping.share.send")}
            </button>
          )}
          <button type="button" className={canShare ? "btn-secondary" : "btn-primary"} onClick={() => void copy()}>
            {copied ? t("shopping.share.copied") : t("shopping.share.copy")}
          </button>
        </div>
      </div>
    </div>
  );
}

/** These come with an exact explanation from the server. */
const EXPLAINED = ["person_not_found", "own_list", "too_many_people"];

function People({ id, sharing, onChange }: { id: string; sharing: ListSharing; onChange: (sharing: ListSharing) => void }) {
  const { t } = useT();
  const { getToken } = useAuth();
  const [query, setQuery] = useState("");
  const [role, setRole] = useState<ListRole>("edit");
  const [found, setFound] = useState<{ id: string; displayName: string }[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const wanted = query.trim();
  const isEmail = wanted.includes("@");

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (e) {
      setError(e instanceof ApiError && EXPLAINED.includes(e.code) ? e.message : apiErrorMessage(t, e));
    } finally {
      setBusy(false);
    }
  }

  const save = (person: ({ uid: string } | { email: string }) & { role: ListRole }) =>
    run(async () => onChange(await api<ListSharing>(`/api/shopping/${id}/people`, { method: "POST", body: person, token: await getToken() })));

  const add = async (person: { uid: string } | { email: string }) => {
    await save({ ...person, role });
    setFound(null);
  };

  const remove = (uid: string) =>
    run(async () => onChange(await api<ListSharing>(`/api/shopping/${id}/people/${encodeURIComponent(uid)}`, { method: "DELETE", token: await getToken() })));

  const search = () =>
    run(async () => setFound((await api<{ profiles: { id: string; displayName: string }[] }>(`/api/profiles?q=${encodeURIComponent(wanted)}`)).profiles));

  const roles = (
    <>
      {LIST_ROLES.map((option) => (
        <option key={option} value={option}>
          {t(`shopping.role.${option}`)}
        </option>
      ))}
    </>
  );

  return (
    <section className="space-y-3 border-t border-stone-200 pt-4">
      <h2 className="font-semibold">{t("shopping.people")}</h2>
      {sharing.people.length > 0 && (
        <ul className="divide-y divide-stone-200">
          {sharing.people.map((person) => (
            <li key={person.uid} className="flex flex-wrap items-center gap-2 py-2">
              <span className="min-w-0 flex-1 break-words text-stone-900">{person.name}</span>
              <select
                className="input w-auto"
                aria-label={t("shopping.roleOf", { name: person.name })}
                disabled={busy}
                value={person.role}
                onChange={(event) => void save({ uid: person.uid, role: event.target.value as ListRole })}
              >
                {roles}
              </select>
              <button type="button" className="btn-ghost px-3" disabled={busy} aria-label={t("shopping.removePerson", { name: person.name })} onClick={() => void remove(person.uid)}>
                {t("shopping.removeOne")}
              </button>
            </li>
          ))}
        </ul>
      )}
      <form
        className="space-y-2"
        onSubmit={(event) => {
          event.preventDefault();
          void (isEmail ? add({ email: wanted }) : search());
        }}
      >
        <label className="label" htmlFor="add-person">
          {t("shopping.addPerson")}
        </label>
        <div className="flex flex-wrap gap-2">
          <input
            id="add-person"
            className="input min-w-0 flex-1 basis-48 text-base"
            autoComplete="off"
            maxLength={isEmail ? 200 : 50}
            aria-describedby="add-person-hint"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setFound(null);
            }}
          />
          <select className="input w-auto" aria-label={t("shopping.role")} value={role} onChange={(event) => setRole(event.target.value as ListRole)}>
            {roles}
          </select>
          <button type="submit" className="btn-secondary" disabled={busy || wanted.length < MIN_SEARCH_LENGTH}>
            {isEmail ? t("shopping.add") : t("shopping.findPerson")}
          </button>
        </div>
        <p id="add-person-hint" className="text-xs text-stone-500">
          {t("shopping.addPersonHint")}
        </p>
      </form>
      {found &&
        (found.length === 0 ? (
          <p className="text-sm text-stone-600">{t("shopping.nobodyFound")}</p>
        ) : (
          <ul className="space-y-1">
            {found.map((person) => (
              <li key={person.id} className="flex items-center gap-2">
                <span className="min-w-0 flex-1 break-words">{person.displayName}</span>
                <button type="button" className="btn-secondary" disabled={busy} aria-label={t("shopping.addOne", { name: person.displayName })} onClick={() => void add({ uid: person.id })}>
                  {t("shopping.add")}
                </button>
              </li>
            ))}
          </ul>
        ))}
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </section>
  );
}
