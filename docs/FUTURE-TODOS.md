# Future todos

Ideas the owner wants built next, with the context an assistant needs to pick them up. Move an item to the "Status" list in
[.github/copilot-instructions.md](../.github/copilot-instructions.md) and delete it here when it is done. Wider open items live in
[HANDOVER.md](HANDOVER.md#13-open-items-and-ideas).

---

## 1. A button to check whether the price is cheaper elsewhere

**Goal.** Today the price comparison starts by itself a moment after a link is entered (and only in the wish form, after a one-time 18+ confirmation).
The owner also wants an explicit **button** for it, for example "Tjek om den er billigere andre steder", so the comparison can be started on demand.

**Where it is needed**
- In the wish form (instead of, or next to, the automatic start; keep the existing debounce logic so a search is never run twice for the same product + link).
- On an already saved wish in the list editor, next to "Opdatér pris", so old wishes can be checked later without re-entering them.

**Context for the implementer**
- UI: `app/src/components/price-compare.tsx` (currently auto-runs from a `useEffect`), pure helpers in `app/src/lib/price-compare.ts`.
- Server: `POST /api/lookup/cheapest` → `lib/server/lookup/cheapest.ts` (two parallel Gemini searches with Google Search grounding: Danish shops incl. pricerunner.dk, and amazon.de).
- Results are **never stored** (Google's grounding terms), so a saved wish needs a fresh search each time the button is pressed. Searches cost money and take about 20–35 s; keep the rate limits (40 per user per hour, `GEMINI_DAILY_LIMIT` per day) and show a clear "searching…" state.
- Decide whether the automatic start should stay. A sensible default is: automatic for new wishes, button everywhere else.

---

## 2. Amazon links like the one below must work

Example that does not work today:
`https://www.amazon.de/-/da/gp/product/B0CZXM4HD8/ref=ox_sc_act_title_1?smid=A3JWKAKR8XB7XF&th=1`

**Not yet investigated.** Suspected causes, to verify one by one:
- Amazon blocks or challenges server-side requests (bot protection, captcha page, HTTP 503/429), so `safeFetchText` gets no usable page. Amazon product pages are also built so that the price is often not in JSON-LD or Open Graph tags, which is all `extractLinkInfo` reads.
- The long URL (`/-/da/` locale segment, `ref=` and `smid=` tracking, `th=1`) may trip validation or confuse the lookup. Try normalising Amazon links to `https://www.amazon.<tld>/dp/<ASIN>` before fetching and before saving.
- The price may be in EUR; the lookup only accepts DKK on `.dk` hosts and does not convert other currencies (`lib/server/lookup/extract.ts`), so a EUR price is deliberately left empty ("Prisen står i EUR").

**Ideas**
- Normalise any Amazon URL to its canonical `/dp/<ASIN>` form (store the clean link, keep the title/image lookup).
- If the page cannot be read, fall back to the AI price search (it already finds Amazon.de prices, sometimes via idealo.de) and show EUR → DKK with the euro amount, labelled as an estimate.
- Make sure the shop check ("AI-screening") treats Amazon sensibly: it should be a known retailer (check `lib/server/trust/retailers.ts` for the `amazon.*` entries).
- Do not hammer Amazon while testing; add a test with a captured page fixture rather than live requests.
- Related files: `lib/server/lookup/link.ts`, `lib/server/lookup/extract.ts`, `lib/server/net/safe-fetch.ts`, `lib/server/trust/*`, `components/wish-form.tsx`.

---

## 3. "Brug prisen" should also replace the wish's link, clearly

**Goal.** When the comparison lists other shops and the owner presses **Brug prisen**, the wish should be able to switch to that shop completely: the price **and** the product link, so the saved wish points to where that price was found.

**Requirements**
- Pressing "Brug prisen" must make it obvious what will change. For example a small confirmation line or toggle: "Brug prisen **og** skift linket til Proshop?" with the old link shown, and an easy way to undo.
- The new link, the price, the source label under the price ("Pris sat manuelt" / "fundet af AI på …") and the **shop check badge** must all stay consistent. Changing the link triggers a new shop check on the server (PATCH already re-checks when the link changes), so the badge describes the new shop, not the old one.
- A price taken from the comparison is a price the owner chose, so it counts as **manual** (the veto rule: automatic lookups must never overwrite it). Decide how the label should read, for example "Pris valgt fra prissammenligning (Proshop)". Do not label it as read automatically from the page.
- Offers without a usable link (`url: null`) cannot replace the link; the button should then only copy the price.
- Many offer links go through Google's grounding redirect (`vertexaisearch.cloud.google.com/...`). Saving such a redirect as the wish link is a poor idea. Resolve it to the real shop URL first (carefully, through `safe-fetch.ts`), or fall back to price-only. Google's terms forbid storing grounded results, so check what exactly may be saved: the price and link the owner explicitly chose are the owner's own data, but do not persist the rest of the comparison.
- Amazon offers sometimes carry a price that was read off idealo.de or pricerunner.dk (`seenOn`). The label must say so.

**Context.** `components/price-compare.tsx` (`onUsePrice`), `components/wish-form.tsx` (`changeMode("manual")`, link/price state), `lib/price-mode.ts`, wish PATCH route `app/api/lists/[id]/wishes/[wishId]/route.ts`.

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
