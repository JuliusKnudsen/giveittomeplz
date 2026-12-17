"use client";

import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api-client";
import type { Profile } from "@/lib/domain";
import { useT } from "@/lib/i18n/client";
import { useAuth } from "./auth-provider";

export function ProfileSettings() {
  const { t, rich } = useT();
  const { user, getToken } = useAuth();
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      try {
        const data = await api<{ profile: Profile | null }>("/api/profile", { token: await getToken() });
        if (cancelled) return;
        setProfile(data.profile);
        setName(data.profile?.displayName ?? user.label);
      } catch {
        if (!cancelled) setMessage({ kind: "error", text: t("people.settings.loadFailed") });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user, getToken, t]);

  function errorText(e: unknown): string {
    if (e instanceof ApiError) {
      if (e.code === "rate_limited") return t("people.settings.rateLimited");
      if (e.code === "invalid_input") return t("people.settings.invalidName");
    }
    return t("common.genericError");
  }

  async function run(action: () => Promise<void>, success: string) {
    setBusy(true);
    setMessage(null);
    try {
      await action();
      setMessage({ kind: "ok", text: success });
    } catch (e) {
      setMessage({ kind: "error", text: errorText(e) });
    } finally {
      setBusy(false);
    }
  }

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    void run(async () => {
      const data = await api<{ profile: Profile }>("/api/profile", {
        method: "PUT",
        body: { displayName: name },
        token: await getToken(),
      });
      setProfile(data.profile);
      setName(data.profile.displayName);
    }, profile ? t("people.settings.saved") : t("people.settings.nowSearchable"));
  };

  const remove = () =>
    run(async () => {
      await api("/api/profile", { method: "DELETE", token: await getToken() });
      setProfile(null);
    }, t("people.settings.removed"));

  if (profile === undefined) {
    return <div className="card text-sm text-stone-500">{message?.text ?? t("people.settings.loading")}</div>;
  }

  return (
    <div className="card space-y-4">
      <div>
        <h2 className="text-xl font-semibold">{t("people.settings.title")}</h2>
        <p className="mt-1 text-sm text-stone-600">
          {rich("people.settings.intro", { public: <strong>{t("people.settings.introPublic")}</strong> })}
        </p>
      </div>

      <form onSubmit={save} className="space-y-3">
        <div>
          <label className="label" htmlFor="display-name">
            {t("people.settings.nameLabel")}
          </label>
          <input
            id="display-name"
            className="input"
            required
            minLength={2}
            maxLength={50}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t("people.settings.namePlaceholder")}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="submit" className="btn-primary" disabled={busy}>
            {profile ? t("people.settings.save") : t("people.settings.makeSearchable")}
          </button>
          {profile && (
            <button type="button" className="btn-danger" disabled={busy} onClick={() => void remove()}>
              {t("people.settings.remove")}
            </button>
          )}
          {profile && (
            <a href={`/u/${profile.id}`} className="btn-ghost">
              {t("people.settings.viewProfile")}
            </a>
          )}
        </div>
      </form>

      {message && (
        <p role={message.kind === "error" ? "alert" : "status"} className={`text-sm ${message.kind === "error" ? "text-red-700" : "text-green-700"}`}>
          {message.text}
        </p>
      )}
    </div>
  );
}
