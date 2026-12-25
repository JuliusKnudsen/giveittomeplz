import { afterEach, beforeEach, describe, expect, it } from "vitest";
import * as otherRoute from "@/app/api/other/route";
import * as songsRoute from "@/app/api/other/songs/route";
import * as songRoute from "@/app/api/other/songs/[id]/route";
import { filterSongs, isPublicDomain, SONG_THEMES, type Song } from "@/lib/songs";
import { isAdmin } from "../admin";
import { SONGS } from "./songs";

const as = (name?: string) => new Request("http://localhost/api/other", { headers: name ? { authorization: `Bearer dev:${name}` } : {} });

describe("the song collection", () => {
  it("shows full lyrics only for songs that are clearly in the public domain", () => {
    for (const song of SONGS) {
      expect(song.lyrics === undefined, song.id).toBe(song.free === undefined);
      if (song.lyrics) expect(isPublicDomain(song.free, 2026), song.id).toBe(true);
      // "Traditional" is only for songs without a known author.
      if (song.free === "traditional") expect(song.words, song.id).toBeNull();
    }
    // Often mistaken for old songs: Harald Bergstedt died in 1965.
    for (const id of ["solen-er-saa-roed-mor", "jeg-ved-en-laerkerede"]) {
      expect(SONGS.find((song) => song.id === id)).not.toHaveProperty("lyrics");
    }
  });

  it("counts 70 full years after the last author's death", () => {
    expect(isPublicDomain(1955, 2026)).toBe(true);
    expect(isPublicDomain(1956, 2026)).toBe(false);
    expect(isPublicDomain(undefined, 2026)).toBe(false);
  });

  it("has unique ids, themes and links to pages without advertising", () => {
    expect(new Set(SONGS.map((song) => song.id)).size).toBe(SONGS.length);
    for (const song of SONGS) {
      expect(song.id).toMatch(/^[a-z0-9-]+$/);
      expect(song.themes.length).toBeGreaterThan(0);
      expect(song.link).toMatch(/^https:\/\/da\.(wikipedia|wikisource)\.org\/wiki\//);
    }
    for (const theme of SONG_THEMES) expect(SONGS.some((song) => song.themes.includes(theme)), theme).toBe(true);
  });

  it("can be searched and filtered", () => {
    const all = { query: "", theme: null, withLyrics: false };
    expect(filterSongs(SONGS, all)).toHaveLength(SONGS.length);
    expect(filterSongs(SONGS, { ...all, query: "LILLE peter, edderkop" }).map((song) => song.id)).toEqual(["lille-peter-edderkop"]);
    expect(filterSongs(SONGS, { ...all, query: "katten står og krummer ryg" }).map((song) => song.id)).toEqual(["hist-hvor-vejen-slaar-en-bugt"]);
    expect(filterSongs(SONGS, { ...all, theme: "lullaby", withLyrics: true }).every((song) => song.lyrics && song.themes.includes("lullaby"))).toBe(true);
    expect(filterSongs(SONGS, { ...all, query: "findes ikke" })).toEqual([]);
  });
});

describe("who may see the section", () => {
  beforeEach(() => {
    process.env.AUTH_MODE = "dev";
    process.env.ADMIN_UIDS = "dev-owner";
    delete process.env.OTHER_VISIBILITY;
  });
  afterEach(() => {
    delete process.env.ADMIN_UIDS;
    delete process.env.SPECIAL_UIDS;
    delete process.env.OTHER_VISIBILITY;
  });

  it("is closed unless it is opened explicitly", async () => {
    for (const route of [otherRoute, songsRoute]) {
      expect((await route.GET(as())).status).toBe(404);
      expect((await route.GET(as("someone"))).status).toBe(404);
      expect((await route.GET(as("owner"))).status).toBe(200);
    }
    process.env.OTHER_VISIBILITY = "Everyone?";
    expect((await songsRoute.GET(as())).status).toBe(404);
  });

  it("lets special users in without making them admins", async () => {
    process.env.SPECIAL_UIDS = "dev-friend, dev-other";
    for (const route of [otherRoute, songsRoute]) {
      expect((await route.GET(as("friend"))).status).toBe(200);
      expect((await route.GET(as("someone"))).status).toBe(404);
      expect((await route.GET(as())).status).toBe(404);
    }
    expect(isAdmin("dev-friend")).toBe(false);
  });

  it("keeps a special user's own text private to them", async () => {
    process.env.SPECIAL_UIDS = "dev-friend";
    const put = (name: string | undefined, id: string, lyrics: unknown) =>
      songRoute.PUT(
        new Request("http://localhost/api/other/songs/x", { method: "PUT", body: JSON.stringify({ lyrics }), headers: name ? { authorization: `Bearer dev:${name}` } : {} }),
        { params: Promise.resolve({ id }) },
      );
    const read = async (name?: string) => {
      const { songs } = (await (await songsRoute.GET(as(name))).json()) as { songs: Song[] };
      return songs.find((song) => song.id === "se-min-kjole")!;
    };

    expect((await put("friend", "se-min-kjole", " La la  \r\nla\n\n\n\nTra ")).status).toBe(200);
    expect(await read("friend")).toMatchObject({ lyrics: "La la\nla\n\nTra", own: true });
    // Not even the owner sees it, and nobody does when the section is opened to all.
    expect(await read("owner")).not.toHaveProperty("lyrics");
    process.env.OTHER_VISIBILITY = "everyone";
    expect(await read()).not.toHaveProperty("lyrics");
    expect(await read("someone")).not.toHaveProperty("lyrics");

    for (const name of [undefined, "someone"]) expect((await put(name, "se-min-kjole", "x")).status).toBe(404);
    expect((await put("friend", "findes-ikke", "x")).status).toBe(404);
    expect((await put("friend", "mester-jakob", "x")).status).toBe(404);
    expect((await put("friend", "se-min-kjole", "x".repeat(8001))).status).toBe(400);
    expect((await put("friend", "se-min-kjole", "æ\n".repeat(4000))).status).toBe(200);
    expect((await put("friend", "se-min-kjole", " ")).status).toBe(200);
    expect(await read("friend")).not.toHaveProperty("lyrics");
  });

  it("is everyone when OTHER_VISIBILITY=everyone", async () => {
    process.env.OTHER_VISIBILITY = "everyone";
    expect(await (await otherRoute.GET(as())).json()).toEqual({ ownerOnly: false });
    const response = await songsRoute.GET(as());
    expect(response.status).toBe(200);
    expect((await response.json()).songs).toHaveLength(SONGS.length);
  });
});
