"use client";

import Link from "next/link";
import { useCallback, useRef, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { useOtherAccess } from "@/components/other/use-other-access";
import { apiErrorMessage } from "@/components/price-tools";
import { api } from "@/lib/api-client";
import { useT } from "@/lib/i18n/client";
import { amountText, MAX_QUANTITY } from "@/lib/item-text";
import { groupShopping, listPath, MAX_ADD_AT_ONCE, MAX_NOTE, MAX_SHOPPING_TEXT, MAX_SHOPPING_TITLE, MAX_UNIT, type ShoppingAction, type ShoppingEntry } from "@/lib/shopping";
import { parseTodos } from "@/lib/todos";
import { openPage } from "./open-page";
import { ShareList } from "./share-list";
import { useDragItem } from "./use-drag-item";
import { useSharedList } from "./use-shared-list";
import { useListWords } from "./words";

const newEntryId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (byte) => byte.toString(16).padStart(2, "0")).join("");

export function SharedList({ id }: { id: string }) {
  const { t } = useT();
  const { user, getToken } = useAuth();
  const pages = useOtherAccess();
  const { list, missing, offline, waiting, error, setError, act, refresh } = useSharedList(id);
  const word = useListWords(list?.kind ?? "shopping");
  const [kind, setKind] = useState<"item" | "category">("item");
  const [categoryId, setCategoryId] = useState("");
  const [draft, setDraft] = useState("");
  const [sharing, setSharing] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [lastDone, setLastDone] = useState<string | null>(null);
  const [asking, setAsking] = useState<"clear" | "delete" | null>(null);
  const [busy, setBusy] = useState(false);
  const { item: dragged, over, ghost, start: startDrag } = useDragItem(useCallback((entryId: string, category: string | null) => act({ type: "move", id: entryId, categoryId: category }), [act]));
  const input = useRef<HTMLTextAreaElement>(null);

  if (missing) {
    return (
      <div className="card space-y-3 text-center text-stone-700">
        <p>{t("shopping.gone")}</p>
        {!user && (
          <p>
            <Link href={`/login?next=${encodeURIComponent(window.location.pathname)}`} className="underline underline-offset-2">
              {t("shopping.signIn")}
            </Link>
          </p>
        )}
      </div>
    );
  }
  if (!list) return <p className="py-12 text-center text-stone-500">{offline ? t("shopping.offline") : t("common.loading")}</p>;

  const { canEdit, kind: listKind } = list;
  const { loose, categories, archive } = groupShopping(list.entries);
  const chosen = categories.some(({ category }) => category.id === categoryId) ? categoryId : "";
  const texts = parseTodos(draft);
  const undoable = archive.find((entry) => entry.id === lastDone);

  function add(event: React.FormEvent) {
    event.preventDefault();
    if (texts.length > MAX_ADD_AT_ONCE || texts.some((text) => text.length > MAX_SHOPPING_TEXT)) {
      setError(t("shopping.tooMuch", { count: MAX_ADD_AT_ONCE, length: MAX_SHOPPING_TEXT }));
      return;
    }
    const entries = texts.map((text) => ({ id: newEntryId(), kind, text, categoryId: kind === "item" && chosen ? chosen : null }));
    act({ type: "add", entries });
    setDraft("");
    if (kind === "category") {
      // The next thing one wants is to fill the new category.
      setCategoryId(entries[entries.length - 1].id);
      setKind("item");
    }
    input.current?.focus();
  }

  function setDone(entry: ShoppingEntry, done: boolean) {
    act({ type: "done", id: entry.id, done });
    setLastDone(done ? entry.id : null);
  }

  function addTo(category: string) {
    setKind("item");
    setCategoryId(category);
    input.current?.focus();
  }

  async function rename(event: React.FormEvent) {
    event.preventDefault();
    try {
      await api(`/api/shopping/${id}`, { method: "PATCH", body: { title: renaming }, token: await getToken() });
      setRenaming(null);
      refresh();
    } catch (e) {
      setError(apiErrorMessage(t, e));
    }
  }

  async function deleteList() {
    setBusy(true);
    try {
      await api(`/api/shopping/${id}`, { method: "DELETE", token: await getToken() });
      openPage(listPath(listKind));
    } catch (e) {
      setError(apiErrorMessage(t, e));
      setAsking(null);
      setBusy(false);
    }
  }

  const row = (entry: ShoppingEntry) =>
    editing === entry.id ? (
      <li key={entry.id}>
        <EditEntry
          entry={entry}
          categories={categories.map(({ category }) => category)}
          categoryHint={word("removeCategoryHint")}
          withDetails={listKind === "shopping"}
          onSave={(changes) => {
            act({ type: "edit", id: entry.id, ...changes });
            setEditing(null);
          }}
          onRemove={() => {
            act({ type: "remove", id: entry.id });
            setEditing(null);
          }}
          onCancel={() => setEditing(null)}
        />
      </li>
    ) : (
      <li key={entry.id} className={`flex items-center ${dragged?.id === entry.id ? "opacity-40" : ""}`}>
        <label className={`flex min-w-0 flex-1 items-center gap-3 py-3 pl-4 text-lg ${canEdit ? "cursor-pointer hover:bg-rose-50" : ""}`}>
          <input type="checkbox" className="h-6 w-6 shrink-0 accent-rose-600" checked={false} disabled={!canEdit} onChange={() => setDone(entry, true)} />
          <span className="min-w-0 break-words text-stone-900">
            {entry.text}
            <Details entry={entry} />
          </span>
        </label>
        {canEdit && categories.length > 0 && (
          // For a mouse or a finger. With a keyboard or a screen reader, the category is changed with the pencil next to it.
          <span
            aria-hidden="true"
            title={t("shopping.drag")}
            className="shrink-0 cursor-grab touch-none p-3 text-stone-400 select-none hover:text-stone-800"
            onPointerDown={(event) => startDrag(event, entry)}
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
              {[6, 12, 18].flatMap((y) => [9, 15].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.7" />))}
            </svg>
          </span>
        )}
        {canEdit && <EditButton label={t("shopping.editOne", { text: entry.text })} onClick={() => setEditing(entry.id)} />}
      </li>
    );
  const dropRing = (zone: string) => (dragged && over === zone && zone !== (dragged.categoryId ?? "") ? "ring-2 ring-rose-600 ring-offset-4" : "");
  const box = "divide-y divide-stone-200 overflow-hidden rounded-2xl border border-stone-200 bg-white";

  return (
    <div className={`mx-auto max-w-2xl space-y-5 pb-20 ${dragged ? "cursor-grabbing select-none" : ""}`}>
      <header className="space-y-2">
        {pages[listKind] && (
          <button type="button" className="text-sm text-stone-500 underline hover:text-stone-800" onClick={() => openPage(listPath(listKind))}>
            {t("shopping.back")}
          </button>
        )}
        {renaming !== null ? (
          <form onSubmit={rename} className="flex gap-2">
            <input
              autoFocus
              required
              className="input text-base"
              aria-label={t("shopping.name")}
              maxLength={MAX_SHOPPING_TITLE}
              value={renaming}
              onChange={(event) => setRenaming(event.target.value)}
            />
            <button type="submit" className="btn-primary">
              {t("shopping.save")}
            </button>
            <button type="button" className="btn-secondary" onClick={() => setRenaming(null)}>
              {t("shopping.cancel")}
            </button>
          </form>
        ) : (
          <div className="flex items-center gap-2">
            <h1 className="min-w-0 flex-1 text-3xl font-bold tracking-tight break-words">{list.title}</h1>
            {list.isOwner && <EditButton label={t("shopping.rename")} onClick={() => setRenaming(list.title)} />}
            <button type="button" className="btn-secondary shrink-0" aria-expanded={sharing} onClick={() => setSharing(!sharing)}>
              {t("shopping.share.open")}
            </button>
          </div>
        )}
        <p role="status" className="flex items-center gap-2 text-sm text-stone-500">
          <span aria-hidden="true" className={`h-2 w-2 rounded-full ${offline ? "bg-amber-500" : "bg-green-600"}`} />
          {offline ? (waiting > 0 ? t("shopping.offlineWaiting", { count: waiting }) : t("shopping.offline")) : t("shopping.live")}
        </p>
      </header>

      {sharing && <ShareList id={id} kind={listKind} title={list.title} isOwner={list.isOwner} />}

      {!canEdit && <p className="rounded-xl bg-stone-100 px-4 py-3 text-sm text-stone-700">{t("shopping.readOnly")}</p>}

      {canEdit && (
        <form onSubmit={add} className="card relative space-y-3" data-drop="">
          {dragged?.categoryId && (
            // Covers the form while dragging, so there is always somewhere to drop "no category" without the page jumping.
            <div
              className={`absolute inset-0 z-10 mb-0! flex items-center justify-center rounded-2xl border-2 border-dashed font-semibold ${over === "" ? "border-rose-600 bg-rose-50 text-rose-700" : "border-stone-300 bg-white text-stone-600"}`}
            >
              {t("shopping.noCategory")}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <div role="group" aria-label={t("shopping.kind")} className="flex rounded-xl border border-stone-300 p-0.5">
              {(["item", "category"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={kind === option}
                  className={`rounded-lg px-3 py-1.5 text-sm font-medium ${kind === option ? "bg-rose-600 text-white" : "text-stone-700 hover:bg-stone-100"}`}
                  onClick={() => setKind(option)}
                >
                  {option === "item" ? word("kind.item") : t("shopping.kind.category")}
                </button>
              ))}
            </div>
            {kind === "item" && categories.length > 0 && (
              <select className="input w-auto min-w-0 flex-1" aria-label={t("shopping.category")} value={chosen} onChange={(event) => setCategoryId(event.target.value)}>
                <option value="">{t("shopping.noCategory")}</option>
                {categories.map(({ category }) => (
                  <option key={category.id} value={category.id}>
                    {category.text}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div className="flex items-start gap-2">
            <textarea
              ref={input}
              className="input min-h-11 text-base"
              aria-label={kind === "item" ? word("addItem") : t("shopping.addCategory")}
              placeholder={kind === "item" ? word("addItem") : t("shopping.addCategory")}
              rows={Math.min(10, Math.max(1, draft.split("\n").length))}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
                event.preventDefault();
                if (texts.length > 0) event.currentTarget.form?.requestSubmit();
              }}
            />
            <button type="submit" className="btn-primary h-11 shrink-0" disabled={texts.length === 0}>
              {texts.length > 1 ? t("shopping.addMany", { count: texts.length }) : t("shopping.add")}
            </button>
          </div>
        </form>
      )}

      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}

      {loose.length > 0 && (
        <ul data-drop="" className={`${box} ${dropRing("")}`}>
          {loose.map(row)}
        </ul>
      )}
      {categories.map(({ category, items }) => (
        <section key={category.id} data-drop={category.id} className={`space-y-1.5 rounded-2xl ${dropRing(category.id)}`}>
          {editing === category.id ? (
            <div className={box}>
              <EditEntry
                entry={category}
                categories={[]}
                categoryHint={word("removeCategoryHint")}
                onSave={({ text }) => {
                  act({ type: "edit", id: category.id, text, categoryId: null });
                  setEditing(null);
                }}
                onRemove={() => {
                  act({ type: "remove", id: category.id });
                  setEditing(null);
                }}
                onCancel={() => setEditing(null)}
              />
            </div>
          ) : (
            <div className="flex items-center gap-1 pl-1">
              <h2 className="min-w-0 flex-1 font-semibold break-words text-stone-700">{category.text}</h2>
              {canEdit && (
                <>
                  <button type="button" className="btn-ghost px-3 text-lg leading-none" aria-label={word("addTo", { category: category.text })} onClick={() => addTo(category.id)}>
                    +
                  </button>
                  <EditButton label={t("shopping.editOne", { text: category.text })} onClick={() => setEditing(category.id)} />
                </>
              )}
            </div>
          )}
          {items.length > 0 && <ul className={box}>{items.map(row)}</ul>}
        </section>
      ))}
      {loose.length === 0 && categories.every(({ items }) => items.length === 0) && <p className="text-stone-500">{word("empty")}</p>}

      {archive.length > 0 && (
        <details className="space-y-2">
          <summary className="cursor-pointer font-semibold text-stone-700">{word("archive", { count: archive.length })}</summary>
          <ul className={box}>
            {archive.map((entry) => (
              <li key={entry.id} className="flex items-center gap-2 py-1.5 pr-2 pl-4">
                <span className="min-w-0 flex-1 break-words text-stone-500 line-through">
                  {[entry.text, amountText(entry)].filter(Boolean).join(", ")}
                </span>
                {canEdit && (
                  <button type="button" className="btn-ghost shrink-0 px-3" aria-label={t("shopping.putBackOne", { text: entry.text })} onClick={() => setDone(entry, false)}>
                    {t("shopping.putBack")}
                  </button>
                )}
              </li>
            ))}
          </ul>
          {canEdit && (
            <button type="button" className="btn-secondary" onClick={() => setAsking("clear")}>
              {t("shopping.clear")}
            </button>
          )}
        </details>
      )}

      {list.isOwner && (
        <button type="button" className="text-sm text-stone-500 underline hover:text-red-700" onClick={() => setAsking("delete")}>
          {t("shopping.delete")}
        </button>
      )}

      {canEdit && undoable && (
        <div className="fixed inset-x-4 bottom-4 z-20 mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-stone-900 py-2 pr-2 pl-4 text-white shadow-lg">
          <span className="min-w-0 flex-1 truncate">✓ {undoable.text}</span>
          <button type="button" className="btn bg-white text-stone-900 hover:bg-stone-100" onClick={() => setDone(undoable, false)}>
            {t("shopping.undo")}
          </button>
          <button type="button" className="px-2 py-1 text-stone-300 hover:text-white" aria-label={t("shopping.dismiss")} onClick={() => setLastDone(null)}>
            ✕
          </button>
        </div>
      )}

      {dragged && (
        <div ref={ghost} aria-hidden="true" className="pointer-events-none fixed top-0 left-0 z-40 h-0 w-0">
          <span className="absolute right-2 bottom-2 block w-max max-w-60 truncate rounded-xl bg-stone-900 px-4 py-2 text-white shadow-lg">{dragged.text}</span>
        </div>
      )}

      <ConfirmDialog
        open={asking !== null}
        title={asking === "delete" ? t("shopping.deleteTitle", { title: list.title }) : t("shopping.clearTitle")}
        confirmLabel={asking === "delete" ? t("shopping.delete") : t("shopping.clear")}
        cancelLabel={t("shopping.cancel")}
        busy={busy}
        onCancel={() => setAsking(null)}
        onConfirm={() => {
          if (asking === "delete") return void deleteList();
          if (archive.length > 0) act({ type: "clear", ids: archive.map((entry) => entry.id) });
          setAsking(null);
        }}
      >
        <p>{asking === "delete" ? t("shopping.deleteBody") : word("clearBody", { count: archive.length })}</p>
      </ConfirmDialog>
    </div>
  );
}

/** The amount and the note, when the item has them. */
function Details({ entry }: { entry: ShoppingEntry }) {
  const amount = amountText(entry);
  return (
    <>
      {amount && <span className="ml-2 text-base whitespace-nowrap text-stone-500">{amount}</span>}
      {entry.note && <span className="block text-sm text-stone-500">{entry.note}</span>}
    </>
  );
}

type EntryChanges = Omit<Extract<ShoppingAction, { type: "edit" }>, "type" | "id">;

function EditButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="shrink-0 rounded-lg p-3 text-stone-400 hover:text-stone-800" aria-label={label} title={label} onClick={onClick}>
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
      </svg>
    </button>
  );
}

function EditEntry({
  entry,
  categories,
  categoryHint,
  withDetails = false,
  onSave,
  onRemove,
  onCancel,
}: {
  entry: ShoppingEntry;
  categories: ShoppingEntry[];
  categoryHint: string;
  /** Also the amount and a note. */
  withDetails?: boolean;
  onSave: (changes: EntryChanges) => void;
  onRemove: () => void;
  onCancel: () => void;
}) {
  const { t } = useT();
  const [text, setText] = useState(entry.text);
  const [categoryId, setCategoryId] = useState(entry.categoryId ?? "");
  const [quantity, setQuantity] = useState(entry.quantity ? String(entry.quantity) : "");
  const [unit, setUnit] = useState(entry.unit ?? "");
  const [note, setNote] = useState(entry.note ?? "");
  const details = { quantity: Number(quantity) || null, unit: unit.trim() || null, note: note.trim() || null };
  return (
    <form
      className="space-y-2 p-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (text.trim()) onSave({ text: text.trim(), categoryId: categoryId || null, ...(withDetails && details) });
      }}
    >
      <input autoFocus required className="input text-base" aria-label={t("shopping.text")} maxLength={MAX_SHOPPING_TEXT} value={text} onChange={(event) => setText(event.target.value)} />
      {withDetails && (
        <div className="flex gap-2">
          <input type="number" inputMode="decimal" step="any" min={0} max={MAX_QUANTITY} className="input w-20 shrink-0 text-base" aria-label={t("shopping.quantity")} placeholder={t("shopping.quantity")} value={quantity} onChange={(event) => setQuantity(event.target.value)} />
          <input className="input w-20 shrink-0 text-base" aria-label={t("shopping.unit")} placeholder={t("shopping.unit")} maxLength={MAX_UNIT} value={unit} onChange={(event) => setUnit(event.target.value)} />
          <input className="input min-w-0 flex-1 text-base" aria-label={t("shopping.note")} placeholder={t("shopping.note")} maxLength={MAX_NOTE} value={note} onChange={(event) => setNote(event.target.value)} />
        </div>
      )}
      {categories.length > 0 && (
        <select className="input" aria-label={t("shopping.category")} value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
          <option value="">{t("shopping.noCategory")}</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.text}
            </option>
          ))}
        </select>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="btn-primary">
          {t("shopping.save")}
        </button>
        <button type="button" className="btn-secondary" onClick={onCancel}>
          {t("shopping.cancel")}
        </button>
        <button type="button" className="btn-danger ml-auto" onClick={onRemove}>
          {t("shopping.remove")}
        </button>
      </div>
      {entry.kind === "category" && <p className="text-xs text-stone-500">{categoryHint}</p>}
    </form>
  );
}
