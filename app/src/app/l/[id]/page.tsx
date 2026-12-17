import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicWishes } from "@/components/public-wishes";
import { SaveListButton } from "@/components/save-list-button";
import { toPublicWish } from "@/lib/domain";
import { formatDate } from "@/lib/format";
import { isValidId } from "@/lib/ids";
import { getT } from "@/lib/i18n/server";
import { getRepository } from "@/lib/repository";

// Reservations change constantly, so this page must never be cached.
export const dynamic = "force-dynamic";

async function loadList(id: string) {
  if (!isValidId(id)) return null;
  const repository = getRepository();
  const list = await repository.getList(id);
  if (!list || list.visibility === "private") return null;
  const [wishes, profile] = await Promise.all([repository.listWishes(id), repository.getProfile(list.ownerId)]);
  // Starred wishes first; the sort is stable, so the owner's order is kept within each group.
  wishes.sort((a, b) => Number(b.priority === "high") - Number(a.priority === "high"));
  return { list, wishes, profile };
}

export async function generateMetadata({ params }: PageProps<"/l/[id]">): Promise<Metadata> {
  const { id } = await params;
  const [data, { t }] = await Promise.all([loadList(id), getT()]);
  if (!data) return { title: t("visitor.list.notFoundTitle"), robots: { index: false } };
  const count = data.wishes.length;
  return {
    title: data.list.title,
    description: count === 1 ? t("visitor.list.metaDescriptionOne") : t("visitor.list.metaDescription", { count }),
    robots: { index: false, follow: false },
  };
}

export default async function PublicListPage({ params }: PageProps<"/l/[id]">) {
  const { id } = await params;
  const [data, { t, rich, locale }] = await Promise.all([loadList(id), getT()]);
  if (!data) notFound();

  const { list, wishes, profile } = data;

  return (
    <div className="space-y-6">
      <header>
        {profile && (
          <Link href={`/u/${profile.id}`} className="text-sm text-stone-500 hover:text-stone-800">
            {rich("visitor.list.from", { name: <span className="font-medium underline">{profile.displayName}</span> })}
          </Link>
        )}
        <h1 className="text-3xl font-bold tracking-tight">{list.title}</h1>
        {list.occasionDate && <p className="mt-1 text-stone-500">📅 {formatDate(list.occasionDate, locale)}</p>}
        {list.description && <p className="mt-3 whitespace-pre-line text-stone-700">{list.description}</p>}
        <div className="mt-3">
          <SaveListButton listId={list.id} ownerId={list.ownerId} />
        </div>
      </header>

      <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-900">
        {t("visitor.list.intro")}
      </p>

      <PublicWishes listId={list.id} ownerId={list.ownerId} wishes={wishes.map(toPublicWish)} />
    </div>
  );
}
