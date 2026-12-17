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
import { useT } from "@/lib/i18n/client";
import { intlLocale } from "@/lib/i18n/config";
import type { Translator } from "@/lib/i18n/translate";
import { useAuth } from "./auth-provider";

const ISSUER = "GiveItToMePlz";

interface Enrollment {
  secret: TotpSecret;
  qrUrl: string;
}

function EmailVerification({ user }: { user: User }) {
  const { t } = useT();
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (user.emailVerified || !user.email) return null;

  async function resend() {
    setError(null);
    try {
      await sendEmailVerification(user);
      setSent(true);
    } catch (e) {
      setError(authErrorMessage(t, e, t("auth.security.verify.failed")));
    }
  }

  return (
    <div className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
      <p className="font-medium">{t("auth.security.verify.title", { email: user.email })}</p>
      <p className="mt-1">{t("auth.security.verify.body")}</p>
      <div className="mt-3 flex items-center gap-3">
        <button type="button" className="btn-secondary" onClick={() => void resend()} disabled={sent}>
          {sent ? t("auth.security.verify.sent") : t("auth.security.verify.resend")}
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
  const { t, locale } = useT();
  const [factors, setFactors] = useState<MultiFactorInfo[]>(() => [...multiFactor(user).enrolledFactors]);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState(() => t("auth.security.mfa.defaultLabel"));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = () => setFactors([...multiFactor(user).enrolledFactors]);

  async function start() {
    setBusy(true);
    setError(null);
    try {
      const session = await multiFactor(user).getSession();
      const secret = await TotpMultiFactorGenerator.generateSecret(session);
      setEnrollment({
        secret,
        qrUrl: secret.generateQrCodeUrl(user.email ?? user.displayName ?? t("auth.security.mfa.qrFallback"), ISSUER),
      });
      setCode("");
    } catch (e) {
      setError(
        authErrorCode(e).includes("operation-not-allowed")
          ? t("auth.security.mfa.notEnabled")
          : authErrorMessage(t, e, t("auth.security.mfa.startFailed")),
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
      setError(t("auth.mfa.codeInvalid"));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const assertion = TotpMultiFactorGenerator.assertionForEnrollment(enrollment.secret, normalized);
      await multiFactor(user).enroll(assertion, name.trim() || t("auth.security.mfa.defaultLabel"));
      setEnrollment(null);
      refresh();
    } catch (e) {
      setError(authErrorMessage(t, e, t("auth.security.mfa.addFailed")));
    } finally {
      setBusy(false);
    }
  }

  async function remove(factor: MultiFactorInfo) {
    if (!window.confirm(t("auth.security.mfa.removeConfirm", { name: factor.displayName ?? t("auth.mfa.defaultName") }))) return;
    setBusy(true);
    setError(null);
    try {
      await multiFactor(user).unenroll(factor);
      refresh();
    } catch (e) {
      setError(authErrorMessage(t, e, t("auth.security.mfa.removeFailed")));
    } finally {
      setBusy(false);
    }
  }

  const totp = factors.filter((factor) => factor.factorId === "totp");

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold">{t("auth.security.mfa.title")}</h2>
        <p className="mt-1 text-sm text-stone-600">{t("auth.security.mfa.intro")}</p>
      </div>

      {totp.length === 0 ? (
        <p className="text-sm text-stone-500">{t("auth.security.mfa.none")}</p>
      ) : (
        <ul className="space-y-2">
          {totp.map((factor) => (
            <li key={factor.uid} className="flex items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white p-3">
              <div className="min-w-0">
                <div className="truncate font-medium">🔐 {factor.displayName ?? t("auth.mfa.defaultName")}</div>
                <div className="text-xs text-stone-500">
                  {t("auth.security.mfa.added", {
                    date: new Date(factor.enrollmentTime).toLocaleDateString(intlLocale(locale)),
                  })}
                </div>
              </div>
              <button type="button" className="btn-danger" disabled={busy} onClick={() => void remove(factor)}>
                {t("auth.security.mfa.remove")}
              </button>
            </li>
          ))}
        </ul>
      )}

      {enrollment ? (
        <form onSubmit={finish} className="space-y-4 rounded-xl border border-stone-200 bg-white p-4">
          <ol className="list-decimal space-y-1 pl-5 text-sm text-stone-700">
            <li>{t("auth.security.mfa.step1")}</li>
            <li>{t("auth.security.mfa.step2")}</li>
            <li>{t("auth.security.mfa.step3")}</li>
          </ol>
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
            <div className="rounded-xl border border-stone-200 bg-white p-2">
              <QRCodeSVG value={enrollment.qrUrl} size={148} />
            </div>
            <div className="min-w-0 text-sm">
              <div className="label">{t("auth.security.mfa.manualKey")}</div>
              <code className="block break-all rounded-lg bg-stone-100 px-2 py-1 font-mono text-xs select-all">
                {enrollment.secret.secretKey}
              </code>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="totp-name">
                {t("auth.security.mfa.name")}
              </label>
              <input id="totp-name" className="input" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="totp-code">
                {t("auth.security.mfa.codeFromApp")}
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
              {t("auth.security.mfa.activate")}
            </button>
            <button type="button" className="btn-ghost" onClick={() => setEnrollment(null)}>
              {t("auth.security.mfa.cancel")}
            </button>
          </div>
        </form>
      ) : (
        <button type="button" className="btn-primary" disabled={busy} onClick={() => void start()}>
          {t("auth.security.mfa.add")}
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
  const { t } = useT();
  const { user, firebaseUser, devMode } = useAuth();

  if (devMode || !firebaseUser) {
    return (
      <div className="card text-sm text-stone-700">
        <p>{t("auth.security.devNotice", { label: user?.label ?? "" })}</p>
      </div>
    );
  }

  const providers = firebaseUser.providerData.map((p) => p.providerId);

  return (
    <div className="space-y-6">
      <div className="card space-y-1 text-sm">
        <div className="font-medium text-stone-900">{firebaseUser.displayName ?? firebaseUser.email}</div>
        {firebaseUser.displayName && firebaseUser.email && <div className="text-stone-500">{firebaseUser.email}</div>}
        <div className="text-stone-500">
          {t("auth.security.signedInWith", { providers: providers.map((id) => providerLabel(t, id)).join(", ") })}
        </div>
      </div>
      <EmailVerification user={firebaseUser} />
      <div className="card">
        <Authenticators user={firebaseUser} />
      </div>
    </div>
  );
}

function providerLabel(t: Translator["t"], id: string): string {
  switch (id) {
    case "google.com":
      return "Google";
    case "microsoft.com":
      return "Microsoft";
    case "github.com":
      return "GitHub";
    case "password":
      return t("auth.security.provider.password");
    default:
      return id;
  }
}
