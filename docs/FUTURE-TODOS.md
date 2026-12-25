# Future todos

Ideas the owner wants built next, with the context an assistant needs to pick them up. Move an item to the "Status" list in
[.github/copilot-instructions.md](../.github/copilot-instructions.md) and delete it here when it is done. Wider open items live in
[HANDOVER.md](HANDOVER.md#13-open-items-and-ideas).

---

## 4. An "Other" section for personal projects (starting with Danish children's songs)

**Goal.** A separate area of the same website for the owner's other personal projects, so no second domain is needed. The first project is a full overview of
**Danish songs the owner can sing for their daughter, without any commercial content** (no ads, no promoted music).

**Plan**
1. Add an **"Andet" / "Other"** area with its own route (for example `/other` or `/andet`) and its own overview page, linked from somewhere discreet (footer or a separate menu entry), not from the wishlist navigation.
2. Build the song overview as the first sub-page: a searchable, filterable list (title, theme/occasion, age, tags such as lullaby, morning, bath time), and a page per song.
3. Later, **hide the whole section from everyone except the owner**. Plan for this from the start: gate the routes and the navigation entry with the existing admin mechanism (`ADMIN_UIDS`, `lib/server/admin.ts`) rather than only hiding links, and keep a clean switch (an env flag or a setting) to turn visibility on for everyone again.
4. Keep it fully inside the existing app: same Next.js project, same i18n layer (Danish first), same Tailwind styling, same hosting. Put data in a new Firestore collection behind the `Repository` interface, or start with a typed content file if the list is small.

**Things to decide or watch out for**
- **Copyright.** Many children's songs are old and in the public domain, but song texts of modern songs are protected. List titles, themes, and links; only show full lyrics for songs that are clearly public domain, and confirm each one. Do not copy lyrics from other sites.
- **Privacy.** This is a personal, family-related page. Do not put personal details about the daughter on a public page. Keep it hidden until it is gated.
- **Honest public wording.** If the section is visible to others while it is being built, say so; keep `/privacy` in sync if it stores anything new.
- **Navigation and SEO.** Mark it `noindex` while it is private so search engines do not pick it up.
- **Shape of the code.** Give the section its own folder (`app/src/app/other/...`) and its own message area in `lib/i18n/messages/` so it stays separate from the wishlist code, and so it can later be moved to its own project if it grows.
- Possible extra ideas for the same area: favourites for the owner, "sing along" mode with large text, random song, and a printable list.
