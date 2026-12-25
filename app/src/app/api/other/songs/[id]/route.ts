import { z } from "zod";
import { getRepository } from "@/lib/repository";
import { MAX_SONG_TEXT } from "@/lib/songs";
import { isSpecialUser } from "@/lib/server/admin";
import { authenticate } from "@/lib/server/auth";
import { json, notFound, parseBody } from "@/lib/server/http";
import { SONGS } from "@/lib/server/other/songs";
import { limited } from "@/lib/server/rate-limit";

const bodySchema = z.object({
  // An empty text removes the saved one.
  lyrics: z
    .string()
    .max(MAX_SONG_TEXT)
    .transform((text) => text.replace(/\r\n?/g, "\n").replace(/[ \t]+$/gm, "").replace(/\n{3,}/g, "\n\n").trim()),
});

/** Saves a special user's own copy of a song's text. Only that user can ever read it, also when the section is open to all. */
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await authenticate(request);
  if (!user || !isSpecialUser(user.uid)) return notFound(request);
  const blocked = limited(request, "song-text", 60, 60_000, user.uid);
  if (blocked) return blocked;
  const { id } = await params;
  const song = SONGS.find((entry) => entry.id === id);
  // Songs that already show their text need no private copy.
  if (!song || song.lyrics) return notFound(request);

  const body = await parseBody(request, bodySchema);
  if ("response" in body) return body.response;
  await getRepository().setSongText(user.uid, id, body.data.lyrics || null);
  return json({ lyrics: body.data.lyrics || null });
}
