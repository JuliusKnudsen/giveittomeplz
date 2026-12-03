"use client";

import { useState } from "react";
import { useAuth } from "./auth-provider";

function errorMessage(error: unknown): string {
  const code = (error as { code?: string })?.code ?? "";
  if (code.includes("invalid-credential") || code.includes("wrong-password") || code.includes("user-not-found")) {
    return "Forkert e-mail eller adgangskode.";
  }
  if (code.includes("email-already-in-use")) return "Der findes allerede en bruger med den e-mail.";
  if (code.includes("weak-password")) return "Adgangskoden skal være mindst 6 tegn.";
  if (code.includes("popup-closed")) return "Login blev afbrudt.";
  return "Kunne ikke logge ind. Prøv igen.";
}

export function SignIn() {
  const { canSignIn, devMode, signInDev, signInWithGoogle, signInWithEmail } = useAuth();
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
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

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
          <button type="button" className="btn-secondary w-full" disabled={busy} onClick={() => void run(signInWithGoogle)}>
            Fortsæt med Google
          </button>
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
