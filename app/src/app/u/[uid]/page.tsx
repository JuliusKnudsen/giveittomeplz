import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatDate } from "@/lib/format";
import { isValidUid } from "@/lib/ids";
import { getT } from "@/lib/i18n/server";
import { getRepository } from "@/lib/repository";

export const dynamic = "force-dynamic";

async function loadProfile(uid: string) {
  if (!isValidUid(uid)) return null;
  const repository = getRepository();
  const profile = await repository.getProfile(uid);
  if (!profile) return null;

  const lists = await repository.listPublicListsByOwner(uid);
  const withCounts = await Promise.all(
    lists.map(async (list) => {
      const wishes = await repository.listWishes(list.id);
      return { list, wishCount: wishes.length, starCount: wishes.filter((w) => w.priority === "high").length };
    }),
  );
  return { profile, lists: withCounts };
}

export async function generateMetadata({ params }: PageProps<"/u/[uid]">): Promise<Metadata> {
  const { uid } = await params;
  const data = await loadProfile(uid);
  const { t } = await getT();
  return {
    title: data ? t("people.profile.metaTitle", { name: data.profile.displayName }) : t("people.profile.notFound"),
    robots: { index: false, follow: false },
  };
}

export default async function ProfilePage({ params }: PageProps<"/u/[uid]">) {
  const { uid } = await params;
  const data = await loadProfile(uid);
  if (!data) notFound();
  const { t, locale } = await getT();

  const { profile, lists } = data;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header className="flex items-center gap-4">
        <span
          aria-hidden
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-rose-100 text-2xl font-semibold text-rose-700"
        >
          {profile.displayName.slice(0, 1).toLocaleUpperCase(locale)}
        </span>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{profile.displayName}</h1>
          <p className="text-sm text-stone-500">{t("people.profile.subtitle", { name: profile.displayName })}</p>
        </div>
      </header>

      {lists.length === 0 ? (
        <div className="card text-sm text-stone-700">
          <p className="font-medium">{t("people.profile.noLists")}</p>
          <p className="mt-1 text-stone-500">{t("people.profile.noListsHint", { name: profile.displayName })}</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {lists.map(({ list, wishCount, starCount }) => (
            <li key={list.id}>
              <Link href={`/l/${list.id}`} className="card block transition hover:border-rose-300 hover:shadow-md">
                <div className="font-semibold text-stone-900">{list.title}</div>
                <div className="mt-1 text-sm text-stone-500">
                  {t(wishCount === 1 ? "people.profile.wishOne" : "people.profile.wishMany", { count: wishCount })}
                  {starCount > 0 && ` · ${t("people.profile.stars", { count: starCount })}`}
                  {list.occasionDate && ` · ${formatDate(list.occasionDate, locale)}`}
                </div>
                {list.description && <p className="mt-2 line-clamp-2 text-sm text-stone-600">{list.description}</p>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
