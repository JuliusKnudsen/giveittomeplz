/** Reading "500 g hakket oksekød" as an amount and a name. Used for speech, so mostly Danish number and unit words. */
export interface ItemAmount {
  quantity: number | null;
  unit: string | null;
}

export const MAX_QUANTITY = 100_000;

const NUMBERS: Record<string, number> = {
  "en halv": 0.5, "et halvt": 0.5, "en": 1, "et": 1, "halvanden": 1.5, "halvandet": 1.5, "to": 2, "tre": 3, "fire": 4, "fem": 5,
  "seks": 6, "syv": 7, "otte": 8, "ni": 9, "ti": 10, "elleve": 11, "tolv": 12, "tyve": 20,
};

/** Short form → other ways to write or say it. */
const SHORT_UNITS: Record<string, string[]> = {
  l: ["liter", "litre", "ltr"],
  dl: ["deciliter"],
  cl: ["centiliter"],
  ml: ["milliliter"],
  kg: ["kilo", "kilogram"],
  g: ["gram", "gr"],
  stk: ["styk", "stykker"],
  pk: ["pakke", "pakker"],
};

/** Containers keep the word that was used, but one tin and two tins are the same unit. */
const CONTAINERS: Record<string, string[]> = {
  "dåse": ["dåser"], "pose": ["poser"], "flaske": ["flasker"], "glas": [], "bakke": ["bakker"], "rulle": ["ruller"], "kasse": ["kasser"],
  "bundt": ["bundter"], "net": [], "karton": ["kartoner"], "bøtte": ["bøtter"], "tube": ["tuber"], "krukke": ["krukker"], "brev": ["breve"], "plade": ["plader"],
};

const lookup = (units: Record<string, string[]>) => new Map(Object.entries(units).flatMap(([unit, others]) => [unit, ...others].map((word) => [word, unit] as const)));
const shortUnits = lookup(SHORT_UNITS);
const containers = lookup(CONTAINERS);

const plain = (text: string) => text.normalize("NFC").toLocaleLowerCase("da").replace(/\s+/g, " ").trim();

/** Two items are the same when only capitals and spaces differ. */
export const itemKey = plain;

const unitKey = (unit: string | null) => {
  const word = plain(unit ?? "").replace(/\.$/, "");
  return shortUnits.get(word) ?? containers.get(word) ?? word;
};
export const sameUnit = (a: string | null, b: string | null) => unitKey(a) === unitKey(b);

const DIGITS = String.raw`\d*½|\d+/\d+|\d+(?:[.,]\d+)?`;
const START = new RegExp(`^(${DIGITS}|(?:${Object.keys(NUMBERS).join("|")})(?=\\s))\\s*(.*)$`, "iu");
/** After these the number belongs to the name: "0,1 % mælk", "3 i 1 shampoo", "6 x 33 cl øl". */
const PART_OF_NAME = /^(?:[\d½%+/.,-]|(?:i|til|og|eller|for|gange)(?:\s|$))/iu;

function toNumber(text: string): number {
  const word = NUMBERS[plain(text)];
  if (word !== undefined) return word;
  if (text.endsWith("½")) return Number(text.slice(0, -1) || 0) + 0.5;
  const [top, bottom] = text.split("/");
  return bottom === undefined ? Number(top.replace(",", ".")) : Number(top) / Number(bottom);
}

/** Splits only when it is clear; otherwise the whole text is the name. No words are ever lost. */
export function parseItemText(input: string): ItemAmount & { name: string } {
  const text = input.replace(/\s+/g, " ").trim();
  const whole = { name: text, quantity: null, unit: null };
  const start = START.exec(text);
  if (!start) return whole;
  // "1.000" is a thousand to a Dane and one to a computer.
  if (/^\d+\.\d{3}$/.test(start[1])) return whole;
  const quantity = Math.round(toNumber(start[1]) * 1000) / 1000;
  if (!(quantity > 0 && quantity <= MAX_QUANTITY)) return whole;

  const glued = /[\d½]$/u.test(start[1]) && text[start[1].length] !== " ";
  const rest = start[2];
  const [first] = rest.split(" ", 1);
  const word = plain(first).replace(/\.$/, "");
  const isTimes = word === "x" || word === "×";
  const unit = shortUnits.get(word) ?? (containers.has(word) ? word : null);
  // "7up" and "3-lags" are names, "500g" and "2x" are amounts.
  if (glued && !unit && !isTimes) return whole;
  const name = unit || isTimes ? rest.slice(first.length).trim() : rest;
  return name === "" || PART_OF_NAME.test(name) ? whole : { name, quantity, unit };
}

const SHOWN = new Intl.NumberFormat("da", { maximumFractionDigits: 3, useGrouping: false });
/** "2 l", "3" or "" as it is shown next to the item. */
export const amountText = ({ quantity, unit }: Partial<ItemAmount>) => [quantity ? SHOWN.format(quantity) : null, unit].filter(Boolean).join(" ");
