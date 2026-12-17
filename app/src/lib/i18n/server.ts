import "server-only";
import { cookies, headers } from "next/headers";
import { LOCALE_COOKIE, readCookie, resolveLocale, type Locale } from "./config";
import { createTranslator } from "./translate";

/** For pages, layouts and server components. */
export async function getLocale(): Promise<Locale> {
  const [cookieStore, headerStore] = await Promise.all([cookies(), headers()]);
  return resolveLocale(cookieStore.get(LOCALE_COOKIE)?.value, headerStore.get("accept-language"));
}

export async function getT() {
  return createTranslator(await getLocale());
}

/** For route handlers, which should read the language from the request they were given. */
export function localeFromRequest(request: Request): Locale {
  return resolveLocale(readCookie(request.headers.get("cookie"), LOCALE_COOKIE), request.headers.get("accept-language"));
}

export const translatorFor = (request: Request) => createTranslator(localeFromRequest(request));
