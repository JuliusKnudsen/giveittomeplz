"use client";

import { useState } from "react";
import { authErrorMessage, isCancelled, normalizeTotpCode } from "@/lib/auth-errors";
import { parseEnabledProviders } from "@/lib/auth-providers";
import { useAuth, type SocialProvider } from "./auth-provider";
import { GitHubIcon, GoogleIcon, MicrosoftIcon } from "./provider-icons";

// NEXT_PUBLIC_* values are inlined at build time, so the variable must be referenced statically.
const ENABLED_PROVIDERS = parseEnabledProviders(process.env.NEXT_PUBLIC_AUTH_PROVIDERS);

const PROVIDERS: { id: SocialProvider; label: string; icon: React.ReactNode }[] = (
  [
    { id: "google", label: "Fortsæt med Google", icon: <GoogleIcon /> },
    { id: "microsoft", label: "Fortsæt med Microsoft", icon: <MicrosoftIcon /> },
    { id: "github", label: "Fortsæt med GitHub", icon: <GitHubIcon /> },
  ] as { id: SocialProvider; label: string; icon: React.ReactNode }[]
).filter((provider) => ENABLED_PROVIDERS.includes(provider.id));

function Divider({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 text-xs tracking-wide text-stone-400 uppercase">
      <span className="h-px flex-1 bg-stone-200" />
      {children}
      <span className="h-px flex-1 bg-stone-200" />
    </div>
  );
}

function ErrorText({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
      {children}
    </p>
  );
}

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
    <div className="space-y-5">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 text-2xl">🔐</div>
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Bekræft det er dig</h1>
        <p className="mt-1 text-sm text-stone-600">
          Åbn din authenticator-app (fx Microsoft Authenticator eller Google Authenticator) og indtast den 6-cifrede kode.
        </p>
      </div>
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
            className="input text-center font-mono text-2xl tracking-[0.4em]"
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            maxLength={7}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="000000"
          />
        </div>
        {error && <ErrorText>{error}</ErrorText>}
        <button type="submit" className="btn-primary h-11 w-full" disabled={busy}>
          Bekræft
        </button>
        <button type="button" className="btn-ghost w-full" onClick={cancelMfa}>
          Annullér
        </button>
      </form>
    </div>
  );
}

function DevLogin() {
  const { signInDev } = useAuth();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (/^[A-Za-z0-9_-]{1,40}$/.test(name)) signInDev(name);
        else setError("Brug kun bogstaver (a-z), tal, - og _.");
      }}
    >
      <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
        Dev-login: kun til lokal test og deaktiveret i produktion.
      </p>
      <div>
        <label className="label" htmlFor="dev-name">
          Brugernavn
        </label>
        <input id="dev-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="fx julius" />
      </div>
      {error && <ErrorText>{error}</ErrorText>}
      <button type="submit" className="btn-primary h-11 w-full">
        Fortsæt
      </button>
    </form>
  );
}

export function SignIn() {
  const { canSignIn, devMode, mfaChallenge, authError, clearAuthError, signInWithProvider, signInWithEmail } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<SocialProvider | "email" | null>(null);

  async function run(kind: SocialProvider | "email", action: () => Promise<void>) {
    setPending(kind);
    setError(null);
    clearAuthError();
    try {
      await action();
      // Provider sign-in leaves the page, so keep the spinner state until it unloads.
      if (kind === "email") setPending(null);
    } catch (e) {
      if (!isCancelled(e)) setError(authErrorMessage(e));
      setPending(null);
    }
  }

  if (mfaChallenge) return <MfaStep />;

  if (!canSignIn) {
    return (
      <div className="space-y-2 text-sm text-stone-700">
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">Login er ikke sat op</h1>
        <p>
          Sæt <code>NEXT_PUBLIC_FIREBASE_*</code> i <code>.env.local</code> (se <code>.env.example</code>), eller brug{" "}
          <code>NEXT_PUBLIC_AUTH_MODE=dev</code> til lokal test.
        </p>
      </div>
    );
  }

  const shownError = error ?? authError;
  const busy = pending !== null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Velkommen 👋</h1>
        <p className="mt-1 text-sm text-stone-600">
          Log ind eller opret en bruger for at lave og styre dine ønskelister. Dine gæster behøver ingen bruger.
        </p>
      </div>

      {devMode ? (
        <DevLogin />
      ) : (
        <>
          {PROVIDERS.length > 0 && (
            <>
              <div className="space-y-3">
                {PROVIDERS.map((provider) => (
                  <button
                    key={provider.id}
                    type="button"
                    disabled={busy}
                    onClick={() => void run(provider.id, () => signInWithProvider(provider.id))}
                    className="relative flex h-11 w-full items-center justify-center rounded-xl border border-stone-300 bg-white
                      text-sm font-medium text-stone-800 shadow-sm transition hover:bg-stone-50 hover:shadow
                      focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500 disabled:opacity-60"
                  >
                    <span className="absolute left-4 flex h-5 w-5 items-center justify-center">{provider.icon}</span>
                    {pending === provider.id ? "Sender dig videre…" : provider.label}
                  </button>
                ))}
              </div>

              <Divider>eller med e-mail</Divider>
            </>
          )}

          <div role="tablist" aria-label="Login eller opret bruger" className="grid grid-cols-2 gap-1 rounded-xl bg-stone-100 p-1 text-sm">
            {[
              { id: false, label: "Log ind" },
              { id: true, label: "Opret bruger" },
            ].map((tab) => (
              <button
                key={tab.label}
                type="button"
                role="tab"
                aria-selected={creating === tab.id}
                onClick={() => setCreating(tab.id)}
                className={`rounded-lg py-1.5 font-medium transition ${
                  creating === tab.id ? "bg-white text-stone-900 shadow-sm" : "text-stone-500 hover:text-stone-800"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <form
            className="space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              void run("email", () => signInWithEmail(email, password, creating));
            }}
          >
            <div>
              <label className="label" htmlFor="email">
                E-mail
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                className="input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="dig@eksempel.dk"
              />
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
                autoComplete={creating ? "new-password" : "current-password"}
                className="input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <button type="submit" className="btn-primary h-11 w-full" disabled={busy}>
              {pending === "email" ? "Vent…" : creating ? "Opret bruger" : "Log ind"}
            </button>
          </form>
        </>
      )}

      {shownError && <ErrorText>{shownError}</ErrorText>}
    </div>
  );
}
