"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api-client";
import { MIN_SEARCH_LENGTH } from "@/lib/domain";
import { useT } from "@/lib/i18n/client";

interface Result {
  id: string;
  displayName: string;
}

type State =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "done"; results: Result[]; query: string }
  | { kind: "error"; message: string };

export function PeopleSearch() {
  const { t, locale } = useT();
  const [query, setQuery] = useState("");
  const [state, setState] = useState<State>({ kind: "idle" });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(0);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  async function run(value: string) {
    const id = ++latest.current;
    setState({ kind: "loading" });
    try {
      const data = await api<{ profiles: Result[] }>(`/api/profiles?q=${encodeURIComponent(value)}`);
      if (id === latest.current) setState({ kind: "done", results: data.profiles, query: value });
    } catch (e) {
      if (id !== latest.current) return;
      setState({
        kind: "error",
        message: e instanceof ApiError && e.status === 429 ? t("people.search.rateLimited") : t("people.search.failed"),
      });
    }
  }

  // Search as you type, but wait for a pause so we do not fire a request per keystroke.
  function onChange(value: string) {
    setQuery(value);
    if (timer.current) clearTimeout(timer.current);
    latest.current++;
    const trimmed = value.trim();
    if (trimmed.length < MIN_SEARCH_LENGTH) {
      setState({ kind: "idle" });
      return;
    }
    timer.current = setTimeout(() => void run(trimmed), 300);
  }

  return (
    <div className="space-y-6">
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          if (timer.current) clearTimeout(timer.current);
          if (query.trim().length >= MIN_SEARCH_LENGTH) void run(query.trim());
        }}
      >
        <label className="label" htmlFor="people-search">
          {t("people.search.nameLabel")}
        </label>
        <div className="flex gap-2">
          <input
            id="people-search"
            type="search"
            autoFocus
            autoComplete="off"
            maxLength={50}
            className="input h-11"
            placeholder={t("people.search.placeholder")}
            value={query}
            onChange={(e) => onChange(e.target.value)}
          />
          <button type="submit" className="btn-primary h-11">
            {t("people.search.submit")}
          </button>
        </div>
      </form>

      {state.kind === "idle" && (
        <p className="text-sm text-stone-500">{t("people.search.hint", { min: MIN_SEARCH_LENGTH })}</p>
      )}
      {state.kind === "loading" && <p className="text-sm text-stone-500">{t("people.search.loading")}</p>}
      {state.kind === "error" && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
          {state.message}
        </p>
      )}
      {state.kind === "done" &&
        (state.results.length === 0 ? (
          <div className="card text-sm text-stone-700">
            <p className="font-medium">{t("people.search.none", { query: state.query })}</p>
                        <p className="mt-1 text-stone-500">{t("people.search.noneHint")}</p>
          </div>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2" aria-label={t("people.search.results")}>
            {state.results.map((person) => (
              <li key={person.id}>
                <Link href={`/u/${person.id}`} className="card flex items-center gap-3 transition hover:border-rose-300 hover:shadow-md">
                  <span
                    aria-hidden
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-100 font-semibold text-rose-700"
                  >
                    {person.displayName.slice(0, 1).toLocaleUpperCase(locale)}
                  </span>
                  <span className="min-w-0 truncate font-medium text-stone-900">{person.displayName}</span>
                </Link>
              </li>
            ))}
          </ul>
        ))}
    </div>
  );
}
