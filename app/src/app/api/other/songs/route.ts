import type { Song } from "@/lib/songs";
import { isSpecialUser } from "@/lib/server/admin";
import { authenticate } from "@/lib/server/auth";
import { json, notFound } from "@/lib/server/http";
import { maySeeOther } from "@/lib/server/other/access";
import { sharedTexts } from "@/lib/server/other/song-texts";
import { SONGS } from "@/lib/server/other/songs";

/** The collection, with the texts special users share filled in, for them only. */
export async function GET(request: Request) {
  if (!(await maySeeOther(request))) return notFound(request);
  const user = await authenticate(request);
  const own = user && (await isSpecialUser(user.uid)) ? await sharedTexts(user.uid) : {};
  const songs: Song[] = SONGS.map((song) => (!song.lyrics && own[song.id] ? { ...song, lyrics: own[song.id], own: true } : song));
  const response = json({ songs });
  response.headers.set("cache-control", "no-store");
  return response;
}
