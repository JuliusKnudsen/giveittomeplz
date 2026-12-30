"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { apiErrorMessage } from "@/components/price-tools";
import { api, ApiError } from "@/lib/api-client";
import { useT } from "@/lib/i18n/client";
import { MAX_KEY_NAME, type ListKey } from "@/lib/shopping";

interface Keys {
  keys: ListKey[];
  /** Only right after creating a key. */
  secret?: string;
}

/** Keys that let a program such as Home Assistant use this one list. Only for the owner. */
export function ListKeys({ id }: { id: string }) {
  const { t, locale } = useT();
  const { getToken } = useAuth();
  const [keys, setKeys] = useState<ListKey[] | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [revoking, setRevoking] = useState<ListKey | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const path = `/api/shopping/${id}/keys`;

  useEffect(() => {
    let cancelled = false;
    getToken()
      .then((token) => api<Keys>(path, { token }))
      .then((result) => {
        if (!cancelled) setKeys(result.keys);
      })
      .catch((e) => {
        if (!cancelled) setError(apiErrorMessage(t, e));
      });
    return () => {
      cancelled = true;
    };
  }, [path, getToken, t]);

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (e) {
      setError(e instanceof ApiError && e.code === "too_many_keys" ? e.message : apiErrorMessage(t, e));
    } finally {
      setBusy(false);
    }
  }

  const create = () =>
    run(async () => {
      const result = await api<Keys>(path, { method: "POST", body: { name: name.trim() }, token: await getToken() });
      setKeys(result.keys);
      setSecret(result.secret ?? null);
      setName("");
    });

  const revoke = (key: ListKey) =>
    run(async () => {
      setKeys((await api<Keys>(`${path}/${key.id}`, { method: "DELETE", token: await getToken() })).keys);
    }).finally(() => setRevoking(null));

  const when = (value: string) => new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));

  return (
    <section className="space-y-3 border-t border-stone-200 pt-4">
      <h2 className="font-semibold">{t("shopping.keys")}</h2>
      <p className="text-sm text-stone-600">{t("shopping.keys.help")}</p>
      <p className="text-sm text-stone-600">{t("shopping.keys.history")}</p>
      {keys && keys.length > 0 && (
        <ul className="divide-y divide-stone-200">
          {keys.map((key) => (
            <li key={key.id} className="flex items-center gap-2 py-2">
              <span className="min-w-0 flex-1 break-words text-stone-900">
                {key.name}
                <span className="block text-xs text-stone-500">
                  {t("shopping.keys.created", { date: when(key.createdAt) })} · {key.lastUsedAt ? t("shopping.keys.used", { date: when(key.lastUsedAt) }) : t("shopping.keys.unused")}
                </span>
              </span>
              <button type="button" className="btn-ghost px-3" disabled={busy} aria-label={t("shopping.keys.revokeOne", { name: key.name })} onClick={() => setRevoking(key)}>
                {t("shopping.keys.revoke")}
              </button>
            </li>
          ))}
        </ul>
      )}
      {secret ? (
        <div role="status" className="space-y-3 rounded-xl border border-stone-300 bg-stone-50 p-3">
          <CopyField label={t("shopping.keys.secret")} value={secret} />
          <p className="text-sm text-stone-700">{t("shopping.keys.once")}</p>
          <CopyField label={t("shopping.keys.address")} value={`${window.location.origin}/api/v1/lists/${id}`} />
          <button type="button" className="btn-secondary" onClick={() => setSecret(null)}>
            {t("shopping.keys.hide")}
          </button>
        </div>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void create();
          }}
        >
          <label className="label" htmlFor="key-name">
            {t("shopping.keys.name")}
          </label>
          <div className="flex flex-wrap gap-2">
            <input
              id="key-name"
              className="input min-w-0 flex-1 basis-48 text-base"
              autoComplete="off"
              maxLength={MAX_KEY_NAME}
              placeholder={t("shopping.keys.namePlaceholder")}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
            <button type="submit" className="btn-secondary" disabled={busy || !name.trim()}>
              {t("shopping.keys.create")}
            </button>
          </div>
        </form>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      <ConfirmDialog
        open={revoking !== null}
        title={t("shopping.keys.revokeTitle", { name: revoking?.name ?? "" })}
        confirmLabel={t("shopping.keys.revoke")}
        cancelLabel={t("shopping.cancel")}
        busy={busy}
        onCancel={() => setRevoking(null)}
        onConfirm={() => revoking && void revoke(revoking)}
      >
        <p>{t("shopping.keys.revokeBody")}</p>
      </ConfirmDialog>
    </section>
  );
}

function CopyField({ label, value }: { label: string; value: string }) {
  const { t } = useT();
  const [copied, setCopied] = useState(false);
  return (
    <label className="block space-y-1">
      <span className="label">{label}</span>
      <span className="flex gap-2">
        <input readOnly className="input min-w-0 flex-1 font-mono text-sm" value={value} onFocus={(event) => event.currentTarget.select()} />
        <button
          type="button"
          className="btn-secondary shrink-0"
          onClick={() => {
            void navigator.clipboard.writeText(value).then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            });
          }}
        >
          {copied ? t("shopping.share.copied") : t("shopping.keys.copy")}
        </button>
      </span>
    </label>
  );
}
