import type { Metadata } from "next";
import { OwnerGate } from "@/components/other/owner-gate";
import { SongList } from "@/components/other/song-list";
import { getT } from "@/lib/i18n/server";
import { otherIsPublic } from "@/lib/server/other/access";
import { SONGS } from "@/lib/server/other/songs";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t(otherIsPublic() ? "other.songs.title" : "other.title") };
}

export default function SongsPage() {
  return otherIsPublic() ? <SongList songs={SONGS} /> : <OwnerGate view="songs" />;
}
