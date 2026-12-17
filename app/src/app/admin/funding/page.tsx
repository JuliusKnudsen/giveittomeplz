"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { RequireAuth } from "@/components/require-auth";
import { api, ApiError } from "@/lib/api-client";
import { formatMoney } from "@/lib/format";
import { useT } from "@/lib/i18n/client";

function AdminFunding() {
  const { t, rich, locale } = useT();
  const { user, getToken } = useAuth();
  const [tips, setTips] = useState<Record<string, number> | null>(null);
  const [denied, setDenied] = useState(false);
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      try {
        const data = await api<{ tips: Record<string, number> }>("/api/admin/funding", { token: await getToken() });
        if (!cancelled) setTips(data.tips);
      } catch (e) {
        if (cancelled) return;
        if (e instanceof ApiError && e.status === 403) setDenied(true);
        else setMessage({ kind: "error", text: t("support.admin.loadFailed") });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user, getToken, t]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const data = await api<{ tips: Record<string, number> }>("/api/admin/funding", {
        method: "PUT",
        body: { month, amount: Number(amount) },
        token: await getToken(),
      });
      setTips(data.tips);
      setAmount("");
      setMessage({ kind: "ok", text: t("support.admin.saved") });
    } catch (e) {
      const invalid = e instanceof ApiError && e.code === "invalid_input";
      setMessage({ kind: "error", text: invalid ? t("support.admin.invalid") : t("support.admin.saveFailed") });
    } finally {
      setBusy(false);
    }
  }

  if (denied) {
    return (
      <div className="card space-y-2 text-sm text-stone-700">
        <h1 className="text-xl font-semibold">{t("support.admin.deniedTitle")}</h1>
        <p>{rich("support.admin.denied", { env: <code>ADMIN_UIDS</code> })}</p>
        <code className="block rounded-lg bg-stone-100 px-3 py-2 break-all select-all">{user?.uid}</code>
      </div>
    );
  }

  const rows = Object.entries(tips ?? {}).sort(([a], [b]) => b.localeCompare(a));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{t("support.admin.title")}</h1>
        <p className="mt-2 text-sm text-stone-600">{t("support.admin.intro")}</p>
      </div>

      <form onSubmit={save} className="card grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <div>
          <label className="label" htmlFor="tip-month">
            {t("support.admin.month")}
          </label>
          <input id="tip-month" type="month" required className="input" value={month} onChange={(e) => setMonth(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="tip-amount">
            {t("support.admin.amount")}
          </label>
          <input id="tip-amount" type="number" required min={0} step="0.01" className="input" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </div>
        <button type="submit" className="btn-primary" disabled={busy}>
          {t("support.admin.save")}
        </button>
      </form>

      {message && (
        <p role={message.kind === "error" ? "alert" : "status"} className={`text-sm ${message.kind === "error" ? "text-red-700" : "text-green-700"}`}>
          {message.text}
        </p>
      )}

      {tips === null ? (
        <p className="text-stone-500">{t("support.admin.loading")}</p>
      ) : rows.length === 0 ? (
        <p className="text-stone-500">{t("support.admin.empty")}</p>
      ) : (
        <ul className="divide-y divide-stone-200 rounded-2xl border border-stone-200 bg-white">
          {rows.map(([key, value]) => (
            <li key={key} className="flex items-center justify-between px-4 py-2 text-sm">
              <span>{key}</span>
              <span className="tabular-nums">{formatMoney(value, "DKK", locale)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function AdminFundingPage() {
  return (
    <RequireAuth>
      <AdminFunding />
    </RequireAuth>
  );
}
