import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicWishes } from "@/components/public-wishes";
import { toPublicWish } from "@/lib/domain";
import { formatDate } from "@/lib/format";
import { isValidId } from "@/lib/ids";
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
  const data = await loadList(id);
  if (!data) return { title: "Liste ikke fundet", robots: { index: false } };
  return {
    title: data.list.title,
    description: `Ønskeliste med ${data.wishes.length} ønsker. Reservér en gave uden at oprette en bruger.`,
    robots: { index: false, follow: false },
  };
}

export default async function PublicListPage({ params }: PageProps<"/l/[id]">) {
  const { id } = await params;
  const data = await loadList(id);
  if (!data) notFound();

  const { list, wishes, profile } = data;

  return (
    <div className="space-y-6">
      <header>
        {profile && (
          <Link href={`/u/${profile.id}`} className="text-sm text-stone-500 hover:text-stone-800">
            Ønskeliste fra <span className="font-medium underline">{profile.displayName}</span>
          </Link>
        )}
        <h1 className="text-3xl font-bold tracking-tight">{list.title}</h1>
        {list.occasionDate && <p className="mt-1 text-stone-500">📅 {formatDate(list.occasionDate)}</p>}
        {list.description && <p className="mt-3 whitespace-pre-line text-stone-700">{list.description}</p>}
      </header>

      <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-900">
        Du behøver ikke en bruger for at reservere. Er det din egen liste? Lad være med at kigge – så bevarer du overraskelsen 🎁
      </p>

      <PublicWishes listId={list.id} wishes={wishes.map(toPublicWish)} />
    </div>
  );
}
