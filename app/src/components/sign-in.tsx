"use client";

import { useState } from "react";
import { authErrorMessage, isCancelled, normalizeTotpCode } from "@/lib/auth-errors";
import { useAuth, type SocialProvider } from "./auth-provider";

const PROVIDERS: { id: SocialProvider; label: string; icon: string }[] = [
  { id: "google", label: "Fortsæt med Google", icon: "🟢" },
  { id: "microsoft", label: "Fortsæt med Microsoft", icon: "🟦" },
  { id: "github", label: "Fortsæt med GitHub", icon: "⚫" },
];

function MfaStep() {
  const { mfaChallenge, completeMfa, cancelMfa } = useAuth();
  const [code, setCode] = useState("");
  const [factorUid, setFactorUid] = useState(mfaChallenge?.factors[0]?.uid);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const normalized = normalizeTotpCode(code);
    if (!normalized) {
      setError("Koden skal være 6 cifre.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await completeMfa(normalized, factorUid);
    } catch (e) {
      setError(authErrorMessage(e, "Kunne ikke bekræfte koden. Prøv igen."));
      setBusy(false);
    }
  }

  return (
    <div className="card mx-auto max-w-md">
      <h2 className="text-xl font-semibold">Bekræft med din authenticator-app</h2>
      <p className="mt-1 mb-4 text-sm text-stone-600">
        Åbn din authenticator-app (fx Microsoft Authenticator eller Google Authenticator) og indtast den 6-cifrede kode.
      </p>
      <form onSubmit={submit} className="space-y-3">
        {mfaChallenge && mfaChallenge.factors.length > 1 && (
          <div>
            <label className="label" htmlFor="mfa-factor">
              Authenticator
            </label>
            <select id="mfa-factor" className="input" value={factorUid} onChange={(e) => setFactorUid(e.target.value)}>
              {mfaChallenge.factors.map((factor) => (
                <option key={factor.uid} value={factor.uid}>
                  {factor.label}
                </option>
              ))}
            </select>
          </div>
        )}
        <div>
          <label className="label" htmlFor="mfa-code">
            Kode
          </label>
          <input
            id="mfa-code"
            className="input text-center font-mono text-lg tracking-widest"
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            maxLength={7}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="123456"
          />
        </div>
        <button type="submit" className="btn-primary w-full" disabled={busy}>
          Bekræft
        </button>
        <button type="button" className="btn-ghost w-full" onClick={cancelMfa}>
          Annullér
        </button>
      </form>
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

export function SignIn() {
  const { canSignIn, devMode, mfaChallenge, signInDev, signInWithProvider, signInWithEmail } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      if (!isCancelled(e)) setError(authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  if (mfaChallenge) return <MfaStep />;
  if (!canSignIn) {
    return (
      <div className="card mx-auto max-w-md text-sm text-stone-700">
        <h2 className="mb-2 text-lg font-semibold">Login er ikke sat op</h2>
        <p>
          Sæt <code>NEXT_PUBLIC_FIREBASE_*</code> i <code>.env.local</code> (se <code>.env.example</code>), eller brug{" "}
          <code>NEXT_PUBLIC_AUTH_MODE=dev</code> til lokal test.
        </p>
      </div>
    );
  }

  return (
    <div className="card mx-auto max-w-md">
      <h2 className="text-xl font-semibold">Log ind for at lave en ønskeliste</h2>
      <p className="mt-1 mb-4 text-sm text-stone-600">
        Kun dig, der laver listen, skal have en bruger. Dine gæster behøver ikke.
      </p>

      {devMode ? (
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (/^[A-Za-z0-9_-]{1,40}$/.test(name)) signInDev(name);
            else setError("Brug kun bogstaver (a-z), tal, - og _.");
          }}
        >
          <p className="rounded-lg bg-amber-50 p-2 text-xs text-amber-800">Dev-login (kun lokalt, deaktiveret i produktion)</p>
          <label className="label" htmlFor="dev-name">
            Brugernavn
          </label>
          <input id="dev-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="fx julius" />
          <button type="submit" className="btn-primary w-full">
            Fortsæt
          </button>
        </form>
      ) : (
        <div className="space-y-4">
          <div className="space-y-2">
            {PROVIDERS.map((provider) => (
              <button
                key={provider.id}
                type="button"
                className="btn-secondary w-full"
                disabled={busy}
                onClick={() => void run(() => signInWithProvider(provider.id))}
              >
                <span aria-hidden>{provider.icon}</span> {provider.label}
              </button>
            ))}
          </div>
          <div className="text-center text-xs text-stone-400">eller</div>
          <form
            className="space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              void run(() => signInWithEmail(email, password, creating));
            }}
          >
            <div>
              <label className="label" htmlFor="email">
                E-mail
              </label>
              <input id="email" type="email" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="password">
                Adgangskode
              </label>
              <input
                id="password"
                type="password"
                required
                minLength={6}
                className="input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <button type="submit" className="btn-primary w-full" disabled={busy}>
              {creating ? "Opret bruger" : "Log ind"}
            </button>
            <button type="button" className="btn-ghost w-full" onClick={() => setCreating(!creating)}>
              {creating ? "Har du allerede en bruger? Log ind" : "Ny her? Opret en bruger"}
            </button>
          </form>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
