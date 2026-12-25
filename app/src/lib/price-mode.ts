import type { PriceChoice, PriceInfo } from "./domain";
import type { MessageKey } from "./i18n/messages";

/** "auto": the server reads the price from the link. "manual": the owner typed it and it is never overwritten. */
export type PriceMode = "auto" | "manual";

/** "chosen": picked by the owner from the price comparison. */
export type PriceSourceKind = "manual" | "chosen" | "link" | "ai";

export const LOOKUP_DEBOUNCE_MS = 700;

/** The owner may type a price, so an existing price only stays automatic if the wish was saved that way. */
export function initialPriceMode(initial?: { autoPrice: boolean; price: number | null } | null): PriceMode {
  if (!initial) return "auto";
  if (initial.price === null) return "auto";
  return initial.autoPrice ? "auto" : "manual";
}

/** Typing a price is a veto; emptying the field hands control back to the automatic lookup. */
export function modeAfterPriceInput(value: string): PriceMode {
  return value.trim() === "" ? "auto" : "manual";
}

/** Returns the normalised URL when it is complete enough to look up, otherwise null. */
export function lookupTarget(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
  const labels = parsed.hostname.split(".");
  const tld = labels[labels.length - 1] ?? "";
  // A half-typed host such as "https://shop.d" must not trigger a request.
  if (labels.length < 2 || tld.length < 2 || labels.some((label) => label === "")) return null;
  return trimmed;
}

/** A lookup starts only for a valid URL that has not been requested already. */
export function shouldStartLookup(target: string | null, previous: string | null): target is string {
  return target !== null && target !== previous;
}

/** Whether an automatic lookup may write its price into the form. */
export function mayApplyLookupPrice(mode: PriceMode, price: number | null): price is number {
  return mode === "auto" && price !== null;
}

export interface PriceSource {
  kind: PriceSourceKind;
  store: string | null;
  seenOn?: string | null;
  original?: PriceChoice["original"];
}

/** The comparison offer a saved price was picked from, or null when it was typed or read automatically. */
export function savedPriceChoice(priceInfo: PriceInfo | null | undefined): PriceChoice | null {
  if (priceInfo?.source !== "manual" || !priceInfo.store) return null;
  return { store: priceInfo.store, seenOn: priceInfo.seenOn ?? null, original: priceInfo.original ?? null };
}

const manualSource = (choice: PriceChoice | null): PriceSource => (choice ? { kind: "chosen", ...choice } : { kind: "manual", store: null });

/** Where a saved price came from. A price without price info counts as typed by hand. */
export function savedPriceSource(price: number | null, priceInfo: PriceInfo | null): PriceSource | null {
  if (price === null) return null;
  if (priceInfo?.source === "link" || priceInfo?.source === "ai") return { kind: priceInfo.source, store: priceInfo.store };
  return manualSource(savedPriceChoice(priceInfo));
}

/** Where the price currently in the form came from; nothing is shown for an empty price or an unknown automatic one. */
export function formPriceSource(price: string, mode: PriceMode, autoSource: PriceSource | null, choice: PriceChoice | null = null): PriceSource | null {
  if (price.trim() === "") return null;
  if (mode === "manual") return manualSource(choice);
  return autoSource;
}

export function priceSourceKey(source: PriceSource): MessageKey {
  if (source.kind === "manual") return "lists.price.source.manual";
  if (source.kind === "chosen") return source.seenOn ? "lists.price.source.chosenSeenOn" : "lists.price.source.chosen";
  const withStore = source.store !== null && source.store !== "";
  if (source.kind === "link") return withStore ? "lists.price.source.link" : "lists.price.source.linkNoStore";
  return withStore ? "lists.price.source.ai" : "lists.price.source.aiNoStore";
}
