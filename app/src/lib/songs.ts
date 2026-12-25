export const SONG_THEMES = ["lullaby", "morning", "evening", "animals", "play", "nature", "winter", "christmas"] as const;
export type SongTheme = (typeof SONG_THEMES)[number];

export interface Song {
  id: string;
  title: string;
  /** Who wrote the words and the tune, as shown on the page. Null when unknown. */
  words: string | null;
  music: string | null;
  themes: SongTheme[];
  /** Verses separated by a blank line. Only for songs whose text is clearly in the public domain, see `free`. */
  lyrics?: string;
  /**
   * Why the full text may be shown: the last death year among everyone who wrote the words and the tune, or
   * "traditional" for a documented old folk rhyme without a known author. Required together with `lyrics`.
   */
  free?: number | "traditional";
  /** True when `lyrics` is the signed-in user's own private copy, which nobody else can see. */
  own?: boolean;
  /** Where the facts come from: a page without advertising. Kept as a reference, not shown on the page. */
  link: string;
}

/** The longest text a user can save for themselves. Even with Danish letters it fits the API's size limit. */
export const MAX_SONG_TEXT = 8000;

/** Copyright in Denmark lasts until the end of the 70th year after the last author's death (ophavsretsloven § 63). */
export function isPublicDomain(free: Song["free"], year: number): boolean {
  return free === "traditional" || (typeof free === "number" && year > free + 70);
}

/** Lower-case letters and digits only, so "sø og land" is found however it is typed. */
export const plain = (value: string) => value.toLocaleLowerCase("da").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

export interface SongFilter {
  query: string;
  theme: SongTheme | null;
  withLyrics: boolean;
}

export function filterSongs(songs: Song[], { query, theme, withLyrics }: SongFilter): Song[] {
  const wanted = plain(query);
  return songs.filter(
    (song) =>
      (!theme || song.themes.includes(theme)) &&
      (!withLyrics || song.lyrics !== undefined) &&
      (!wanted || plain([song.title, song.words, song.music, song.lyrics].filter(Boolean).join(" ")).includes(wanted)),
  );
}
