import { admin } from "./admin";
import { api } from "./api";
import { auth } from "./auth";
import { common } from "./common";
import { home } from "./home";
import { lists } from "./lists";
import { other } from "./other";
import { people } from "./people";
import { privacy } from "./privacy";
import { saved } from "./saved";
import { shopping } from "./shopping";
import { support } from "./support";
import { todo } from "./todo";
import { trust } from "./trust";
import { visitor } from "./visitor";
import type { Locale } from "../config";

export const areas = { common, home, auth, lists, visitor, trust, people, support, privacy, api, saved, other, todo, shopping, admin };

type Areas = typeof areas;
export type MessageKey = {
  [A in keyof Areas]: `${A}.${Extract<keyof Areas[A]["da"], string>}`;
}[keyof Areas];

/** Areas that are only rendered on the server, so they are not sent to the browser. */
const SERVER_ONLY: ReadonlyArray<keyof Areas> = ["privacy", "api"];

export type Messages = Record<string, string>;

export function messagesFor(locale: Locale, { forClient = false }: { forClient?: boolean } = {}): Messages {
  const flat: Messages = {};
  for (const [name, area] of Object.entries(areas) as [keyof Areas, Areas[keyof Areas]][]) {
    if (forClient && SERVER_ONLY.includes(name)) continue;
    for (const [key, value] of Object.entries(area[locale] as Record<string, string>)) {
      flat[`${name}.${key}`] = value;
    }
  }
  return flat;
}
