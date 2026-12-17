import type { Metadata } from "next";
import { PeopleSearch } from "@/components/people-search";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("people.search.metaTitle"), description: t("people.search.metaDescription"), robots: { index: false } };
}

export default async function SearchPage() {
  const { t } = await getT();
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{t("people.search.title")}</h1>
        <p className="mt-2 text-stone-600">{t("people.search.intro")}</p>
      </div>
      <PeopleSearch />
    </div>
  );
}
