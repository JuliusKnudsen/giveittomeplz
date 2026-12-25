"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { api } from "@/lib/api-client";
import { useT } from "@/lib/i18n/client";
import type { Song } from "@/lib/songs";
import { OtherHome } from "./other-home";
import { SongList } from "./song-list";
import { SongView } from "./song-view";

/** Shows the section to special users while it is locked for everyone else. The server decides; nothing is in the page until it says yes. */
export function OwnerGate({ view, songId }: { view: "home" | "songs" | "song"; songId?: string }) {
  const { t } = useT();
  const { user, loading, getToken } = useAuth();
  const [answer, setAnswer] = useState<{ uid: string; songs: Song[] | null } | null>(null);
  const uid = user?.uid ?? null;

  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    (async () => {
      const songs = await getToken()
        .then((token) => api<{ songs: Song[] }>("/api/other/songs", { token }))
        .then((data) => data.songs)
        .catch(() => null);
      if (!cancelled) setAnswer({ uid, songs });
    })();
    return () => {
      cancelled = true;
    };
  }, [uid, getToken]);

  const songs = answer && answer.uid === uid ? answer.songs : undefined;
  if (loading || (uid && songs === undefined)) return <p className="py-12 text-center text-stone-500">{t("common.loading")}</p>;
  const song = songs?.find((entry) => entry.id === songId);
  if (!songs || (view === "song" && !song)) return <p className="card text-center text-stone-700">{t("other.notFound")}</p>;
  // Based on the latest answer, because an import saves many texts in a row.
  const keep = (id: string, lyrics: string | null) =>
    setAnswer((latest) =>
      latest?.songs
        ? { ...latest, songs: latest.songs.map((entry) => (entry.id === id ? { ...entry, lyrics: lyrics ?? undefined, own: lyrics !== null } : entry)) }
        : latest,
    );
  if (view === "song" && song) {
    return <SongView song={song} onSaved={(lyrics) => keep(song.id, lyrics)} />;
  }
  return view === "songs" ? <SongList songs={songs} onSaved={keep} /> : <OtherHome />;
}
