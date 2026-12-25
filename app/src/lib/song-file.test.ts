import { describe, expect, it } from "vitest";
import { parseSongFile } from "./song-file";
import { MAX_SONG_TEXT, type Song } from "./songs";

const song = (id: string, title: string, extra: Partial<Song> = {}): Song => ({ id, title, words: null, music: null, themes: ["play"], link: "", ...extra });
const songs = [song("a", "Den første, sang"), song("b", "Anden"), song("c", "Fri", { lyrics: "x" }), song("d", "Min", { lyrics: "old", own: true })];

describe("parseSongFile", () => {
  it("reads titles and texts, however the title is typed", () => {
    const file = "Vejledning\r\n\r\n### den FØRSTE sang\r\nLinje et\r\nLinje to\r\n\r\nVers to\r\n\r\n### Min\r\nnew\r\n";
    expect(parseSongFile(file, songs)).toEqual({
      texts: [
        { id: "a", title: "Den første, sang", lyrics: "Linje et\nLinje to\n\nVers to" },
        { id: "d", title: "Min", lyrics: "new" },
      ],
      skipped: [],
    });
  });

  it("leaves empty songs and songs that already have their text alone, and reports the rest", () => {
    expect(parseSongFile("### Den første sang\n\n### Fri\ntekst\n### Ukendt\ntekst\n### Anden\n" + "x".repeat(MAX_SONG_TEXT + 1), songs)).toEqual({
      texts: [],
      skipped: ["Ukendt", "Anden"],
    });
    expect(parseSongFile("bare tekst", songs)).toEqual({ texts: [], skipped: [] });
  });
});
