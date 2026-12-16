"use client";

import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api-client";
import type { Profile } from "@/lib/domain";
import { useAuth } from "./auth-provider";

export function ProfileSettings() {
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
        if (!cancelled) setMessage({ kind: "error", text: "Kunne ikke hente din profil." });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user, getToken]);

  async function run(action: () => Promise<void>, success: string) {
    setBusy(true);
    setMessage(null);
    try {
      await action();
      setMessage({ kind: "ok", text: success });
    } catch (e) {
      setMessage({ kind: "error", text: e instanceof ApiError ? e.message : "Noget gik galt. Prøv igen." });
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
    }, profile ? "Dit navn er gemt." : "Du kan nu findes via søgning.");
  };

  const remove = () =>
    run(async () => {
      await api("/api/profile", { method: "DELETE", token: await getToken() });
      setProfile(null);
    }, "Du kan ikke længere findes via søgning.");

  if (profile === undefined) {
    return <div className="card text-sm text-stone-500">{message?.text ?? "Indlæser profil…"}</div>;
  }

  return (
    <div className="card space-y-4">
      <div>
        <h2 className="text-xl font-semibold">Find mig via søgning</h2>
        <p className="mt-1 text-sm text-stone-600">
          Slå det til, hvis familie og venner skal kunne søge dit navn op og se dine <strong>offentlige</strong> lister. Det er
          fra som standard, og kun dit navn vises, aldrig din e-mail. Lister, du ikke har gjort offentlige, vises ikke.
        </p>
      </div>

      <form onSubmit={save} className="space-y-3">
        <div>
          <label className="label" htmlFor="display-name">
            Navn, som andre søger på
          </label>
          <input
            id="display-name"
            className="input"
            required
            minLength={2}
            maxLength={50}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="fx Julius Knudsen"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="submit" className="btn-primary" disabled={busy}>
            {profile ? "Gem navn" : "Gør mig søgbar"}
          </button>
          {profile && (
            <button type="button" className="btn-danger" disabled={busy} onClick={() => void remove()}>
              Fjern mig fra søgning
            </button>
          )}
          {profile && (
            <a href={`/u/${profile.id}`} className="btn-ghost">
              Se min profil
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
