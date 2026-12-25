import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OwnerGate } from "@/components/other/owner-gate";
import { SongView } from "@/components/other/song-view";
import { getT } from "@/lib/i18n/server";
import { otherIsPublic } from "@/lib/server/other/access";
import { SONGS } from "@/lib/server/other/songs";

export const dynamic = "force-dynamic";

const findSong = (id: string) => SONGS.find((song) => song.id === id);

export async function generateMetadata({ params }: PageProps<"/andet/sange/[id]">): Promise<Metadata> {
  const { t } = await getT();
  const song = otherIsPublic() ? findSong((await params).id) : undefined;
  return { title: song?.title ?? t("other.title") };
}

export default async function SongPage({ params }: PageProps<"/andet/sange/[id]">) {
  const { id } = await params;
  // In owner mode the page says nothing about which songs exist.
  if (!otherIsPublic()) return <OwnerGate view="song" songId={id} />;
  const song = findSong(id);
  if (!song) notFound();
  return <SongView song={song} />;
}
