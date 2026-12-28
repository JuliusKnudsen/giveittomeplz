import type { Metadata } from "next";
import { getT } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("privacy.meta.title"), description: t("privacy.meta.description") };
}

const EMAIL_PATTERN = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-xl font-semibold text-stone-900">{title}</h2>
      <div className="space-y-2 text-stone-700">{children}</div>
    </section>
  );
}

function ExternalLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a className="underline" href={href} target="_blank" rel="noreferrer noopener">
      {children}
    </a>
  );
}

export default async function PrivacyPage() {
  const { t, rich } = await getT();
  const operator = process.env.OPERATOR_NAME?.trim().slice(0, 100) || null;
  const rawEmail = process.env.CONTACT_EMAIL?.trim() ?? "";
  const email = EMAIL_PATTERN.test(rawEmail) ? rawEmail : null;
  const repo = process.env.REPO_URL?.trim() || null;
  // Statistics exist only when a measurement id is configured (and never with the local dev login).
  const analytics = Boolean(process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID) && process.env.NEXT_PUBLIC_AUTH_MODE !== "dev";

  return (
    <article className="mx-auto max-w-2xl space-y-8 leading-relaxed">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">{t("privacy.title")}</h1>
        <p className="text-sm text-stone-500">{t("privacy.updated")}</p>
        <p className="text-stone-700">
          {rich("privacy.intro.body", {
            strong: <strong>{t("privacy.intro.strong")}</strong>,
            end: t(analytics ? "privacy.intro.endAnalytics" : "privacy.intro.endPlain"),
          })}
        </p>
      </header>

      <Section title={t("privacy.controller.title")}>
        <p>
          {operator ? <strong>{operator}</strong> : t("privacy.controller.fallback")} {t("privacy.controller.rest")}
        </p>
        <p>
          {email
            ? rich("privacy.controller.email", {
                email: (
                  <a className="underline" href={`mailto:${email}`}>
                    {email}
                  </a>
                ),
              })
            : repo
              ? rich("privacy.controller.repo", { link: <ExternalLink href={repo}>{t("privacy.controller.repoLink")}</ExternalLink> })
              : t("privacy.controller.none")}
        </p>
      </Section>

      <Section title={t("privacy.visitor.title")}>
        <p>{t("privacy.visitor.intro")}</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>{t("privacy.visitor.reserve")}</li>
          <li>{t("privacy.visitor.key")}</li>
          <li>{t("privacy.visitor.ip")}</li>
        </ul>
      </Section>

      <Section title={t("privacy.owner.title")}>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong>{t("privacy.owner.login.label")}</strong> {t("privacy.owner.login.body")}
          </li>
          <li>
            <strong>{t("privacy.owner.mfa.label")}</strong> {t("privacy.owner.mfa.body")}
          </li>
          <li>
            <strong>{t("privacy.owner.lists.label")}</strong> {t("privacy.owner.lists.body")}
          </li>
          <li>
            <strong>{t("privacy.owner.shared.label")}</strong> {t("privacy.owner.shared.body")}
          </li>
          <li>
            <strong>{t("privacy.owner.profile.label")}</strong> {t("privacy.owner.profile.body")}
          </li>
        </ul>
      </Section>

      <Section title={t("privacy.links.title")}>
        <ul className="list-disc space-y-1 pl-5">
          <li>{t("privacy.links.fetch")}</li>
          <li>{t("privacy.links.pagePrice")}</li>
          <li>{t("privacy.links.site")}</li>
          <li>{t("privacy.links.siteAi")}</li>
          <li>{t("privacy.links.siteResult")}</li>
          <li>{t("privacy.links.ai")}</li>
        </ul>
      </Section>

      <Section title={t("privacy.support.title")}>
        <p>{t("privacy.support.body")}</p>
      </Section>

      <Section title={t("privacy.storage.title")}>
        <p>{rich("privacy.storage.intro", { strong: <strong>{t("privacy.storage.neverSold")}</strong> })}</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong>{t("privacy.storage.google.label")}</strong> {t("privacy.storage.google.body")}
          </li>
          <li>
            <strong>{t("privacy.storage.provider.label")}</strong> {t("privacy.storage.provider.body")}
          </li>
          {analytics && (
            <li>
              <strong>{t("privacy.storage.analytics.label")}</strong>
              {t("privacy.storage.analytics.body")}
            </li>
          )}
          <li>
            <strong>{t("privacy.storage.mobilepay.label")}</strong>
            {t("privacy.storage.mobilepay.body")}
          </li>
        </ul>
      </Section>

      <Section title={t(analytics ? "privacy.cookies.titleAnalytics" : "privacy.cookies.title")}>
        <p>
          <strong>{t("privacy.cookies.necessary.label")}</strong>{" "}
          {t("privacy.cookies.necessary.body", { consent: analytics ? t("privacy.cookies.necessary.consent") : "" })}
        </p>
        <p>
          <strong>{t("privacy.cookies.language.label")}</strong> {t("privacy.cookies.language.body")}
        </p>
        {analytics ? (
          <>
            <p>
              <strong>{t("privacy.cookies.stats.label")}</strong>{" "}
              {t("privacy.cookies.stats.body", { allow: t("common.consent.allow") })}
            </p>
            <p>{t("privacy.cookies.stats.no", { settings: t("common.footer.cookieSettings") })}</p>
          </>
        ) : (
          <p>{t("privacy.cookies.none")}</p>
        )}
      </Section>

      <Section title={t("privacy.retention.title")}>
        <p>{t("privacy.retention.body")}</p>
      </Section>

      <Section title={t("privacy.rights.title")}>
        <p>
          {rich("privacy.rights.body", {
            link: <ExternalLink href="https://www.datatilsynet.dk">{t("privacy.rights.authority")}</ExternalLink>,
          })}
        </p>
      </Section>

      <Section title={t("privacy.legal.title")}>
        <p>{t("privacy.legal.body")}</p>
      </Section>

      <p className="text-sm text-stone-500">
        {t("privacy.openSource")}
        {repo ? (
          <>
            {" "}
            {t("privacy.openSource.on")} <ExternalLink href={repo}>GitHub</ExternalLink>
          </>
        ) : null}
        .
      </p>
    </article>
  );
}
