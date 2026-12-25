import { getRepository } from "@/lib/repository";
import type { Song } from "@/lib/songs";
import { isSpecialUser } from "@/lib/server/admin";
import { authenticate } from "@/lib/server/auth";
import { json, notFound } from "@/lib/server/http";
import { maySeeOther } from "@/lib/server/other/access";
import { SONGS } from "@/lib/server/other/songs";

/** The collection, with the signed-in special user's own private texts filled in. */
export async function GET(request: Request) {
  if (!(await maySeeOther(request))) return notFound(request);
  const user = await authenticate(request);
  const own = user && isSpecialUser(user.uid) ? await getRepository().getSongTexts(user.uid) : {};
  const songs: Song[] = SONGS.map((song) => (!song.lyrics && own[song.id] ? { ...song, lyrics: own[song.id], own: true } : song));
  const response = json({ songs });
  response.headers.set("cache-control", "no-store");
  return response;
}
