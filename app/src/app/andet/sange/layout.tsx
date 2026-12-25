import type { Viewport } from "next";

// Also darkens the phone's own bar around the page.
export const viewport: Viewport = { themeColor: "#14100d" };

/** The songs are read aloud in dark rooms, so the whole screen is dim here, see `.dim-page` in globals.css. */
export default function SongsLayout({ children }: LayoutProps<"/andet/sange">) {
  return <div className="dim-page">{children}</div>;
}
