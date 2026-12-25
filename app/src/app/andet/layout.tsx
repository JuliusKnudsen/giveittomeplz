import type { Metadata } from "next";

/** A personal corner of the site: kept out of search engines, whoever may see it. */
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function OtherLayout({ children }: LayoutProps<"/andet">) {
  return children;
}
