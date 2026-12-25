import { MAX_SONG_TEXT, plain, type Song } from "./songs";

export interface SongFileResult {
  texts: { id: string; title: string; lyrics: string }[];
  /** Headings that match no song, or whose text is too long to save. */
  skipped: string[];
}

/**
 * Reads a plain text file with many songs: "### Title" on its own line, then the text. Anything before the first heading
 * is a note to the reader. Songs without text under them are left alone, so a half-filled file never deletes anything.
 */
export function parseSongFile(content: string, songs: Song[]): SongFileResult {
  const result: SongFileResult = { texts: [], skipped: [] };
  const parts = content.replace(/\r\n?/g, "\n").split(/^###[ \t]*(.*)$/m);
  for (let i = 1; i < parts.length; i += 2) {
    const title = parts[i].trim();
    const lyrics = parts[i + 1].trim();
    if (!lyrics) continue;
    const song = songs.find((entry) => plain(entry.title) === plain(title));
    if (!song || lyrics.length > MAX_SONG_TEXT) result.skipped.push(title);
    // Songs that come with their text need no private copy.
    else if (song.own || !song.lyrics) result.texts.push({ id: song.id, title: song.title, lyrics });
  }
  return result;
}
