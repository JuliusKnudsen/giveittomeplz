import "server-only";
import { getRepository } from "@/lib/repository";

/** All special users share one set of texts, stored under this name instead of a user id. */
const SHARED = "_special";

export const saveSharedText = (songId: string, lyrics: string | null) => getRepository().setSongText(SHARED, songId, lyrics);

/** The shared texts. Texts this user saved before sharing existed are moved in first, without replacing a shared one. */
export async function sharedTexts(uid: string): Promise<Record<string, string>> {
  const repo = getRepository();
  const [shared, earlier] = await Promise.all([repo.getSongTexts(SHARED), repo.getSongTexts(uid)]);
  await Promise.all(
    Object.entries(earlier).map(async ([songId, lyrics]) => {
      if (!shared[songId]) {
        await repo.setSongText(SHARED, songId, lyrics);
        shared[songId] = lyrics;
      }
      await repo.setSongText(uid, songId, null);
    }),
  );
  return shared;
}
