"use client";

import { useT } from "@/lib/i18n/client";
import type { ListKind } from "@/lib/shopping";

/** The texts that differ between a shopping list and a todo list. Everything else is shared, under "shopping". */
type ListWord = "title" | "intro" | "namePlaceholder" | "kind.item" | "addItem" | "addTo" | "empty" | "archive" | "removeCategoryHint" | "clearBody";

export function useListWords(kind: ListKind) {
  const { t } = useT();
  return (word: ListWord, values?: Parameters<typeof t>[1]) => t(`${kind}.${word}`, values);
}
