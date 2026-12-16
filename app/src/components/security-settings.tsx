"use client";

import {
  multiFactor,
  sendEmailVerification,
  TotpMultiFactorGenerator,
  type MultiFactorInfo,
  type TotpSecret,
  type User,
} from "firebase/auth";
import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";
import { authErrorCode, authErrorMessage, normalizeTotpCode } from "@/lib/auth-errors";
import { useAuth } from "./auth-provider";

const ISSUER = "GiveItToMePlz";

interface Enrollment {
  secret: TotpSecret;
  qrUrl: string;
}

function EmailVerification({ user }: { user: User }) {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (user.emailVerified || !user.email) return null;

  async function resend() {
    setError(null);
    try {
      await sendEmailVerification(user);
      setSent(true);
    } catch (e) {
      setError(authErrorMessage(e, "Kunne ikke sende e-mailen. Prøv igen om lidt."));
    }
  }

  return (
    <div className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
      <p className="font-medium">Bekræft din e-mail ({user.email})</p>
      <p className="mt-1">
        Du skal have bekræftet din e-mail, før du kan tilføje en authenticator-app. Åbn linket i den mail, vi har sendt, og log
        derefter ind igen.
      </p>
      <div className="mt-3 flex items-center gap-3">
        <button type="button" className="btn-secondary" onClick={() => void resend()} disabled={sent}>
          {sent ? "Sendt ✓" : "Send e-mailen igen"}
        </button>
        {error && (
          <span role="alert" className="text-red-700">
            {error}
          </span>
        )}
      </div>
    </div>
  );
}

function Authenticators({ user }: { user: User }) {
  const [factors, setFactors] = useState<MultiFactorInfo[]>(() => [...multiFactor(user).enrolledFactors]);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("Min authenticator");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = () => setFactors([...multiFactor(user).enrolledFactors]);

  async function start() {
    setBusy(true);
    setError(null);
    try {
      const session = await multiFactor(user).getSession();
      const secret = await TotpMultiFactorGenerator.generateSecret(session);
      setEnrollment({ secret, qrUrl: secret.generateQrCodeUrl(user.email ?? user.displayName ?? "bruger", ISSUER) });
      setCode("");
    } catch (e) {
      setError(
        authErrorCode(e).includes("operation-not-allowed")
          ? "Authenticator-app er ikke slået til for projektet. Aktivér TOTP under Authentication → Sign-in method → Multi-factor authentication i Firebase."
          : authErrorMessage(e, "Kunne ikke starte opsætningen. Prøv igen."),
      );
    } finally {
      setBusy(false);
    }
  }

  async function finish(event: React.FormEvent) {
    event.preventDefault();
    if (!enrollment) return;
    const normalized = normalizeTotpCode(code);
    if (!normalized) {
      setError("Koden skal være 6 cifre.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const assertion = TotpMultiFactorGenerator.assertionForEnrollment(enrollment.secret, normalized);
      await multiFactor(user).enroll(assertion, name.trim() || "Min authenticator");
      setEnrollment(null);
      refresh();
    } catch (e) {
      setError(authErrorMessage(e, "Kunne ikke tilføje authenticator-appen. Prøv igen."));
    } finally {
      setBusy(false);
    }
  }

  async function remove(factor: MultiFactorInfo) {
    if (!window.confirm(`Fjern “${factor.displayName ?? "Authenticator-app"}”? Din konto bliver mindre sikker.`)) return;
    setBusy(true);
    setError(null);
    try {
      await multiFactor(user).unenroll(factor);
      refresh();
    } catch (e) {
      setError(authErrorMessage(e, "Kunne ikke fjerne authenticator-appen. Prøv igen."));
    } finally {
      setBusy(false);
    }
  }

  const totp = factors.filter((factor) => factor.factorId === "totp");

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold">Tofaktor-login (authenticator-app)</h2>
        <p className="mt-1 text-sm text-stone-600">
          Beskyt din konto med en engangskode fra en app som Microsoft Authenticator, Google Authenticator eller 1Password.
          Du bliver bedt om koden, hver gang du logger ind.
        </p>
      </div>

      {totp.length === 0 ? (
        <p className="text-sm text-stone-500">Ingen authenticator-app tilknyttet endnu.</p>
      ) : (
        <ul className="space-y-2">
          {totp.map((factor) => (
            <li key={factor.uid} className="flex items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white p-3">
              <div className="min-w-0">
                <div className="truncate font-medium">🔐 {factor.displayName ?? "Authenticator-app"}</div>
                <div className="text-xs text-stone-500">
                  Tilføjet {new Date(factor.enrollmentTime).toLocaleDateString("da-DK")}
                </div>
              </div>
              <button type="button" className="btn-danger" disabled={busy} onClick={() => void remove(factor)}>
                Fjern
              </button>
            </li>
          ))}
        </ul>
      )}

      {enrollment ? (
        <form onSubmit={finish} className="space-y-4 rounded-xl border border-stone-200 bg-white p-4">
          <ol className="list-decimal space-y-1 pl-5 text-sm text-stone-700">
            <li>Åbn din authenticator-app og vælg “Tilføj konto”.</li>
            <li>Scan QR-koden, eller indtast nøglen manuelt.</li>
            <li>Skriv den 6-cifrede kode, som appen viser.</li>
          </ol>
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
            <div className="rounded-xl border border-stone-200 bg-white p-2">
              <QRCodeSVG value={enrollment.qrUrl} size={148} />
            </div>
            <div className="min-w-0 text-sm">
              <div className="label">Nøgle til manuel indtastning</div>
              <code className="block break-all rounded-lg bg-stone-100 px-2 py-1 font-mono text-xs select-all">
                {enrollment.secret.secretKey}
              </code>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="totp-name">
                Navn
              </label>
              <input id="totp-name" className="input" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="totp-code">
                Kode fra appen
              </label>
              <input
                id="totp-code"
                className="input font-mono tracking-widest"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={7}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="123456"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <button type="submit" className="btn-primary" disabled={busy}>
              Aktivér
            </button>
            <button type="button" className="btn-ghost" onClick={() => setEnrollment(null)}>
              Annullér
            </button>
          </div>
        </form>
      ) : (
        <button type="button" className="btn-primary" disabled={busy} onClick={() => void start()}>
          Tilføj authenticator-app
        </button>
      )}

      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

export function SecuritySettings() {
  const { user, firebaseUser, devMode } = useAuth();

  if (devMode || !firebaseUser) {
    return (
      <div className="card text-sm text-stone-700">
        <p>
          Du er logget ind med det lokale dev-login ({user?.label}). Tofaktor-login findes kun med rigtige Firebase-konti.
        </p>
      </div>
    );
  }

  const providers = firebaseUser.providerData.map((p) => p.providerId);

  return (
    <div className="space-y-6">
      <div className="card space-y-1 text-sm">
        <div className="font-medium text-stone-900">{firebaseUser.displayName ?? firebaseUser.email}</div>
        {firebaseUser.displayName && firebaseUser.email && <div className="text-stone-500">{firebaseUser.email}</div>}
        <div className="text-stone-500">Logget ind med: {providers.map(providerLabel).join(", ")}</div>
      </div>
      <EmailVerification user={firebaseUser} />
      <div className="card">
        <Authenticators user={firebaseUser} />
      </div>
    </div>
  );
}

function providerLabel(id: string): string {
  switch (id) {
    case "google.com":
      return "Google";
    case "microsoft.com":
      return "Microsoft";
    case "github.com":
      return "GitHub";
    case "password":
      return "E-mail og adgangskode";
    default:
      return id;
  }
}
