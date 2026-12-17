import { Fragment, type ReactNode } from "react";
import type { Locale } from "./config";
import { messagesFor, type MessageKey, type Messages } from "./messages";

export type Params = Record<string, string | number>;
export type RichParams = Record<string, ReactNode>;

const PLACEHOLDER = /\{(\w+)\}/g;

export function interpolate(template: string, params?: Params): string {
  if (!params) return template;
  return template.replace(PLACEHOLDER, (whole, name: string) => (name in params ? String(params[name]) : whole));
}

export interface Translator {
  locale: Locale;
  /** Plain text with `{name}` placeholders replaced. */
  t: (key: MessageKey, params?: Params) => string;
  /** Like `t`, but placeholders may be replaced by React nodes, e.g. links. */
  rich: (key: MessageKey, params: RichParams) => ReactNode;
}

export function createTranslator(locale: Locale, messages: Messages = messagesFor(locale)): Translator {
  const lookup = (key: string) => messages[key] ?? key;
  return {
    locale,
    t: (key, params) => interpolate(lookup(key), params),
    rich: (key, params) =>
      lookup(key)
        .split(/\{(\w+)\}/g)
        .map((part, index) => (index % 2 === 1 ? <Fragment key={index}>{params[part] ?? `{${part}}`}</Fragment> : part)),
  };
}
