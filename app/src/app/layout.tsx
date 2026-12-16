import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { Analytics } from "@/components/analytics";
import { AuthProvider } from "@/components/auth-provider";
import { ConsentBanner, ConsentSettingsLink } from "@/components/consent-banner";
import { FundingBar } from "@/components/funding-bar";
import { SiteHeader } from "@/components/site-header";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin", "latin-ext"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: { default: "GiveItToMePlz – ønskelister uden reklamer", template: "%s · GiveItToMePlz" },
  description:
    "Lav en ønskeliste og del den med familie og venner. Ingen reklamer, ingen tvungen profil for gæster, og man kan reservere gaver anonymt.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="da"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <AuthProvider>
          <FundingBar />
          <SiteHeader />
          <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8">{children}</main>
          <footer className="border-t border-stone-200 py-6 text-center text-sm text-stone-500">
            Gratis og open source · Ingen reklamer · Dine data sælges aldrig ·{" "}
            <Link href="/support" className="underline underline-offset-2 hover:text-stone-800">
              Støt siden
            </Link>
            {" · "}
            <Link href="/privacy" className="underline underline-offset-2 hover:text-stone-800">
              Privatliv
            </Link>
            <ConsentSettingsLink />
          </footer>
          <ConsentBanner />
          <Analytics />
        </AuthProvider>
      </body>
    </html>
  );
}
