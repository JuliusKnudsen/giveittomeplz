import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { Analytics } from "@/components/analytics";
import { AuthProvider } from "@/components/auth-provider";
import { ConsentBanner, ConsentSettingsLink } from "@/components/consent-banner";
import { FundingBar } from "@/components/funding-bar";
import { SiteHeader } from "@/components/site-header";
import { I18nProvider } from "@/lib/i18n/client";
import { messagesFor } from "@/lib/i18n/messages";
import { getLocale, getT } from "@/lib/i18n/server";
import { createTranslator } from "@/lib/i18n/translate";
import { otherIsPublic } from "@/lib/server/other/access";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin", "latin-ext"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
    title: { default: t("common.meta.title"), template: "%s · GiveItToMePlz" },
    description: t("common.meta.description"),
  };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const locale = await getLocale();
  const { t } = createTranslator(locale);

  return (
    <html
      lang={locale}
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <I18nProvider locale={locale} messages={messagesFor(locale, { forClient: true })}>
          <AuthProvider>
            <FundingBar />
            <SiteHeader />
            <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8">{children}</main>
            <footer className="border-t border-stone-200 py-6 text-center text-sm text-stone-500">
              {t("common.footer.tagline")} ·{" "}
              <Link href="/support" className="underline underline-offset-2 hover:text-stone-800">
                {t("common.footer.support")}
              </Link>
              {" · "}
              <Link href="/privacy" className="underline underline-offset-2 hover:text-stone-800">
                {t("common.footer.privacy")}
              </Link>
              {otherIsPublic() && (
                <>
                  {" · "}
                  <Link href="/andet" className="underline underline-offset-2 hover:text-stone-800">
                    {t("other.title")}
                  </Link>
                </>
              )}
              <ConsentSettingsLink />
            </footer>
            <ConsentBanner />
            <Analytics />
          </AuthProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
