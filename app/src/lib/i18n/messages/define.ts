/**
 * One area of translations. Danish is the source of truth; English must have exactly the same keys,
 * which the compiler enforces. Values may contain `{name}` placeholders.
 */
export function defineArea<const T extends Record<string, string>>(area: {
  da: T;
  en: { [K in keyof NoInfer<T>]: string };
}) {
  return area;
}
