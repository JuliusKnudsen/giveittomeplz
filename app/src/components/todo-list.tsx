"use client";

import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api-client";
import { useT } from "@/lib/i18n/client";
import { MAX_TODO_TEXT, MAX_TODOS_AT_ONCE, parseTodos, splitTodos, type Todo } from "@/lib/todos";
import { useAuth } from "./auth-provider";
import { apiErrorMessage } from "./price-tools";

/** A special user's private todo list. The server decides who gets in; everyone else sees a missing page. */
export function TodoList() {
  const { t } = useT();
  const { user, getToken } = useAuth();
  const [todos, setTodos] = useState<Todo[] | null>(null);
  const [missing, setMissing] = useState(false);
  const [draft, setDraft] = useState("");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const uid = user?.uid;

  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    getToken()
      .then((token) => api<{ todos: Todo[] }>("/api/todos", { token }))
      .then((result) => {
        if (!cancelled) setTodos(result.todos);
      })
      .catch((e) => {
        if (cancelled) return;
        if (e instanceof ApiError && e.status === 404) setMissing(true);
        else setError(apiErrorMessage(t, e));
      });
    return () => {
      cancelled = true;
    };
  }, [uid, getToken, t]);

  if (missing) return <p className="card text-center text-stone-700">{t("todo.notFound")}</p>;

  const texts = parseTodos(draft);

  async function add(event: React.FormEvent) {
    event.preventDefault();
    if (texts.length > MAX_TODOS_AT_ONCE || texts.some((text) => text.length > MAX_TODO_TEXT)) {
      setError(t("todo.tooMuch", { count: MAX_TODOS_AT_ONCE, length: MAX_TODO_TEXT }));
      return;
    }
    setAdding(true);
    setError(null);
    try {
      const added = await api<{ todos: Todo[] }>("/api/todos", { method: "POST", body: { texts }, token: await getToken() });
      setTodos((current) => [...(current ?? []), ...added.todos]);
      setDraft("");
    } catch (e) {
      setError(apiErrorMessage(t, e));
    } finally {
      setAdding(false);
    }
  }

  const replace = (todo: Todo) => setTodos((current) => current?.map((entry) => (entry.id === todo.id ? todo : entry)) ?? null);

  /** Shown at once; put back if the server says no. */
  async function setDone(todo: Todo, done: boolean) {
    setError(null);
    replace({ ...todo, doneAt: done ? new Date().toISOString() : null });
    try {
      replace((await api<{ todo: Todo }>(`/api/todos/${todo.id}`, { method: "PATCH", body: { done }, token: await getToken() })).todo);
    } catch (e) {
      replace(todo);
      setError(apiErrorMessage(t, e));
    }
  }

  async function remove(todo: Todo) {
    setError(null);
    try {
      await api(`/api/todos/${todo.id}`, { method: "DELETE", token: await getToken() });
      setTodos((current) => current?.filter((entry) => entry.id !== todo.id) ?? null);
    } catch (e) {
      setError(apiErrorMessage(t, e));
    }
  }

  const { open, done } = splitTodos(todos ?? []);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header className="space-y-1">
        <h1 className="text-3xl font-bold tracking-tight">{t("todo.title")}</h1>
        <p className="text-stone-600">{t("todo.intro")}</p>
      </header>

      <form onSubmit={add} className="card space-y-2">
        <label className="label" htmlFor="new-todo">
          {t("todo.add")}
        </label>
        <div className="flex items-start gap-2">
          <textarea
            id="new-todo"
            className="input min-h-11 text-base"
            rows={Math.min(10, Math.max(1, draft.split("\n").length))}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              // Enter adds, Shift+Enter makes a new line.
              if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
              event.preventDefault();
              if (texts.length > 0 && !adding) event.currentTarget.form?.requestSubmit();
            }}
            aria-describedby="new-todo-hint"
          />
          <button type="submit" className="btn-primary h-11 shrink-0" disabled={adding || todos === null || texts.length === 0}>
            {texts.length > 1 ? t("todo.addMany", { count: texts.length }) : t("todo.addButton")}
          </button>
        </div>
        <p id="new-todo-hint" className="text-xs text-stone-500">
          {t("todo.hint")}
        </p>
      </form>

      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}

      {todos === null ? (
        !error && <p className="text-stone-500">{t("common.loading")}</p>
      ) : open.length === 0 ? (
        <p className="text-stone-500">{t("todo.empty")}</p>
      ) : (
        <ul className="divide-y divide-stone-200 overflow-hidden rounded-2xl border border-stone-200 bg-white">
          {open.map((todo) => (
            <li key={todo.id}>
              <label className="flex cursor-pointer items-start gap-3 px-4 py-3 hover:bg-rose-50">
                <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-rose-600" checked={false} onChange={() => void setDone(todo, true)} />
                <span className="min-w-0 break-words text-stone-900">{todo.text}</span>
              </label>
            </li>
          ))}
        </ul>
      )}

      {done.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-stone-700">{t("todo.done", { count: done.length })}</h2>
          <ul className="divide-y divide-stone-200 overflow-hidden rounded-2xl border border-stone-200 bg-white/60">
            {done.map((todo) => (
              <li key={todo.id} className="flex items-center gap-1 px-4 py-1.5">
                <span className="min-w-0 flex-1 break-words text-stone-500 line-through">{todo.text}</span>
                <button type="button" className="btn-ghost shrink-0 px-3" aria-label={t("todo.undoOne", { text: todo.text })} onClick={() => void setDone(todo, false)}>
                  {t("todo.undo")}
                </button>
                <button type="button" className="btn-ghost shrink-0 px-3" aria-label={t("todo.deleteOne", { text: todo.text })} onClick={() => void remove(todo)}>
                  {t("todo.delete")}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
