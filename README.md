# Oblivion Alchemy IRL

**Every flora alchemy ingredient in *The Elder Scrolls IV: Oblivion*, paired with its real-world botanical twin.**

Flip a card to leave Cyrodiil behind: the front is the in-game ingredient (icon, four alchemy effects, weight, value); the back is the real plant or fungus that shares its **looks** and/or **qualities** — with a photo, scientific name, why it matches, image credit, and a link to Wikipedia. Sign in and tap the heart to keep a personal grimoire of favorites.

- **Live app:** https://oblivionalcemyirl.vercel.app
- **Repo:** https://github.com/Daniel-SchaeferJ/OblivionAlchemyIRL
- **Security & quality audit:** [`AUDIT.md`](./AUDIT.md)

![Oblivion Alchemy IRL — desktop](./docs/screenshot-home.png)
![Flipped card — real-world counterpart](./docs/screenshot-flipped.png)

## What's in the codex

- **72 flora ingredients** from vanilla Oblivion — flowers, herbs, grasses, ferns, vines, mushrooms/fungi, seeds, roots, leaves, nectars and plant-grown produce.
- **Scope decisions:** flora only. Creature parts (Daedra Heart, Bonemeal…), mineral salts (Fire/Frost/Void Salts), crafted foods (Bread Loaf, Cheese Wedge, Sweetroll…) and non-plant/fantasy items are excluded. Flora that grows in the Planes of Oblivion (Bloodgrass, Harrada, Spiddal Stick) *is* included — it's a plant. *Shivering Isles* ingredients are not included.
- **66 distinct alchemy effects**, colour-coded by family (Restore / Damage / Fortify / Resist / Shield / other).
- **72 real-world counterparts** with verified, high-resolution photographs from Wikimedia Commons via Wikipedia, including author/licence credit on each card.
- Oblivion data (names, effects, weight, value, descriptions, icons) comes from the [Unofficial Elder Scrolls Pages](https://en.uesp.net/wiki/Oblivion:Ingredients).

## Features & interactions

| Area | What you can do |
|---|---|
| **Cards** | Click/tap or press `Enter`/`Space` to flip a card; the back shows the real-world plant, match badges, reasoning and Wikipedia link. Respects `prefers-reduced-motion`. |
| **Explore** | Typo-tolerant, relevance-ranked search across ingredient names, counterpart names, scientific names, effects and descriptions (e.g. `ninroot` → **Nirnroot**, `lavnder` → **Lavender**, multi-word queries are AND-ed with a phrase bonus); filter by any of the 66 effects; see live result counts and clear filters. |
| **Auth** | Real email + password accounts via Supabase Auth — create account, sign in, sign out, inline validation and friendly error messages. No demo accounts or hardcoded users. |
| **Favorites** | Signed-in users tap the heart on any card; favorites persist in Postgres per user and survive reloads. Favorites are protected by row-level security. |
| **Grimoire** | Logged-in users can toggle **My grimoire** to see only their favorites, with an empty state that guides them back to the card grid. |
| **Delight** | If a signed-out visitor taps a heart, the sign-in dialog opens and the favorite is completed automatically once they authenticate. |
| **Speed** | Card photos and icons are cached in the browser/CDN for a year (`immutable`); photos are preloaded on hover/focus/touch; flipped cards are remembered in `localStorage` so reopened cards are already flipped when you return. |
| **Map** | Every card has a **map emblem** at the top-left, across from the favorite heart (Oblivion side). It opens a modal Cyrodiil map highlighting the ingredient's regions, high-concentration cells and specific settlements, landmarks and dungeons; pins are clickable for notes, with a grouped location list, a Planes of Oblivion inset for planar ingredients, harvestability badge and a link to the UESP wiki page. |
| **Potions?** | Every card has a **Potions?** link at the bottom-left of **both** faces. On the **Oblivion (front) side** it opens a large responsive card listing every potion effect that ingredient can contribute to, what each potion does, and which other flora in the codex share that effect (with icons) so you can combine them — partner chips are clickable with Back navigation, a quick 2-ingredient mix suggestion, and a collapsible "How mixing works in Oblivion" explainer. On the **real-world (back) side** it opens the same style of card describing the real counterpart's real-life uses (culinary, herbal/traditional, dye, fragrance, industrial, ornamental) with category pills, traditional preparations, a prominent safety note for toxic plants, and a collapsible disclaimer + verified sources. Icons/photos are direct immutable static images and the dialog has no backdrop blur, so it opens almost instantly. |

## Tech stack

- **Language:** TypeScript (required: Rust or TypeScript)
- **Framework:** Next.js 16 (App Router, React 19, Tailwind CSS 4)
- **Auth + database:** Supabase — Auth (email/password) + Postgres with row-level security, attached through the Vercel Marketplace integration
- **Hosting:** Vercel (Hobby), auto-deploying on pushes to `main` via the Vercel GitHub integration; security headers include CSP, HSTS, `X-Frame-Options: DENY`, COOP/CORP `same-origin`
- **Data:** static JSON (`data/plants.json`) drives the catalogue; the same data is seeded into the `plants` table, and `favorites` references it with a foreign key.

### Project layout

```
app/                     Next.js App Router (layout, page, global styles, icon)
components/              AuthProvider/AuthModal, SiteHeader, Grimoire, PlantCard, MapDialog, PotionDialog
lib/                     Typed plant catalogue, locations/map metadata + Supabase browser client
data/plants.json         Merged, verified dataset (72 plants)
data/ingredient-locations.json  Where each ingredient can be found: regions, map pin coordinates, notes & wiki sources
data/potions.json        Oblivion potion effect metadata & mechanics notes (compatible partners derived from plant effects)
data/real-uses.json      Real-world usages, preparations, safety notes & sources per ingredient
data/raw/                Source datasets collected by delegated research agents
public/images/real/      72 optimised WebP photos (≈900px wide)
public/images/oblivion/  72 in-game ingredient icons (from UESP)
supabase/migrations/     SQL schema, RLS policies, grants
scripts/seed.mjs         Applies migration + seeds the plants table
scripts/fetch-images.mjs Image downloader/optimiser used during data prep
```

### Database & security model

- `data/raw/ingredient-locations.json` — location research artifact produced by a delegated agent from the UESP Oblivion wiki: 72 ingredients, 659 location entries (regions, settlements, landmarks, dungeons, containers, vendors and Planes of Oblivion) with wiki-faithful notes and sources. `data/ingredient-locations.json` is the runtime data, adding map coordinates resolved from UESP's Cyrodiil map data and exterior-cell references. The parchment map is `public/images/cyrodiil-map.webp` (UESP original Cyrodiil map, credited in the UI).
- `data/raw/potions.json` — full Oblivion potion research artifact produced and validated by a delegated agent from UESP: 66 effect descriptions/potion names and, for each of the 72 flora, every effect it can contribute to with the list of other codex flora that share it. `data/potions.json` ships the compact effect metadata; compatible partner lists are derived at runtime from the plant effects and verified identical to the research output.
- `data/raw/real-uses.json` — real-world usages research artifact produced by a delegated agent and validated against all 72 real counterparts: 271 uses across 7 categories, traditional preparations for 62/72, safety notes for 52/72 (toxic species such as foxglove, monkshood, deadly nightshade and fly agaric are flagged), and 90 verified source URLs, plus an educational-use disclaimer. `data/real-uses.json` is the minified runtime data consumed by `lib/real-uses.ts`.
- `public.plants` — reference catalogue. `SELECT` granted to `anon`/`authenticated`; writes are not granted to API roles at all (seeded by the project owner).
- `public.favorites` — `(user_id, plant_slug)` primary key, `user_id` FK → `auth.users` (cascade), `plant_slug` FK → `plants` (cascade).
  - RLS enabled. Policies allow **select / insert / delete only when `auth.uid() = user_id`**.
  - No `UPDATE` policy and no `UPDATE` grant — favorites are immutable rows.
  - `anon` has no privileges on `favorites`.
- The browser uses only the public `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. The service-role key is never referenced by client code (verified in the built bundle).

### Caching, rate limiting & abuse protection

- **CDN & browser caching:** the prerendered HTML is CDN-cached; `/images/*` is served with `Cache-Control: public, max-age=31536000, immutable`; `/_next/static/*` is immutable by Next.js default.
- **Client card cache (`lib/card-cache.ts`):** flipped card slugs are stored in `localStorage` and restored on load; back-face photos are mounted only on hover, focus, touch, flip or cached restore, so the initial page doesn't download hidden photos.
- **Application guard (`proxy.ts`):** runs before HTML/route requests — blocks scanner user agents and common probe paths (`.env`, `.git`, `wp-admin`, `phpmyadmin`, `*.php`, …) with 403, enforces a 25-req/10 s burst and 90-req/min sustained limit with 429 + `Retry-After`, escalates repeat offenders up to 15 minutes, and rejects non-GET/HEAD/OPTIONS methods. Static assets bypass the proxy and are served straight from the CDN.
- **Platform DDoS protection:** Vercel's automatic DDoS mitigation remains active on all plans. A project-level Vercel Firewall rate-limit rule was tested and then **removed**: on the Hobby plan, the resulting Vercel Security Checkpoint challenge could lock out legitimate visitors sharing an IP after a traffic burst ("Failed to verify your browser"). Distributed rate limiting can be layered back in on Vercel Pro WAF or with Upstash Redis; the in-app guard stays dependency-free and protects the served routes.

Full results are in [`AUDIT.md`](./AUDIT.md).

## Run locally

**Prerequisites:** Node.js 22+, npm. You need a Supabase project (or use the Vercel-linked one).

```bash
git clone https://github.com/Daniel-SchaeferJ/OblivionAlchemyIRL.git
cd OblivionAlchemyIRL
npm install
```

### 1. Environment variables

Create `.env.local` with the Supabase credentials for your project:

```bash
# either pull them from the linked Vercel project:
npx vercel env pull .env.local
# or copy from Supabase → Project Settings → API / Database:
# NEXT_PUBLIC_SUPABASE_URL=...
# NEXT_PUBLIC_SUPABASE_ANON_KEY=...
# SUPABASE_URL=...
# SUPABASE_ANON_KEY=...
# SUPABASE_SERVICE_ROLE_KEY=...     # only used for local seeding/admin; NEVER expose to the browser
# POSTGRES_URL=...                  # pooled connection string
# POSTGRES_URL_NON_POOLING=...      # direct connection string (used by the seed script)
```

> Supabase Auth → Sign In / Providers → Email → **Confirm email** is turned **off** in the linked project, so new sign-ups are signed in immediately. (If you point this at a fresh Supabase project, turn it off there too.)

### 2. Create the schema and seed the database

```bash
npm run seed
```

This is idempotent: it applies `supabase/migrations/0001_init.sql` and upserts all 72 plants from `data/plants.json`.

> If your machine is behind a TLS-inspecting proxy and `pg` reports `SELF_SIGNED_CERT_IN_CHAIN`, run `NODE_TLS_REJECT_UNAUTHORIZED=0 npm run seed` locally (never in production).

### 3. Start the app

```bash
npm run dev        # http://localhost:3000
npm run build      # production build
npm run start      # serve production build
```

## What currently works

- Full catalogue of 72 Oblivion flora ingredients with verified effects, weight/value, description and in-game icon.
- 3D flip cards to real-world counterparts with photos, scientific names, match badges, reasoning and licence credits.
- Fuzzy, typo-tolerant, relevance-ranked search (`lib/search.ts`) plus effect filter, result count, clear filters, empty state.
- Real email/password sign-up, sign-in, sign-out with validation and friendly error states. Supabase connection is preconnected/warmed at page load so the first auth request skips DNS/TLS setup, and the session is stored in `localStorage` for a single-request token exchange.
- Favorites persisted per-user in Postgres with RLS; **My grimoire** filter view; optimistic UI with revert on error; pending favorite auto-completes after sign-in.
- Responsive layout verified at 390 / 768 / 1440 px with no horizontal overflow and no console errors.
- Security headers, CSP, strict RLS/grant model, `npm audit` clean; see [`AUDIT.md`](./AUDIT.md).
- Deployed on Vercel with auto-deploy from `main`.

## What is incomplete / known limitations

- No password reset flow, OAuth providers, profile editing or account deletion UI.
- No pagination/virtualisation — all 72 cards render at once (fine at this size).
- Real-world counterparts are editorial research (looks and/or qualities), not an exhaustive ethnobotany; 7 fictional/fantasy-flavoured plants map on looks only.
- In-game icons come from UESP at native 48–96 px (rendered at 48 px so 48 px icons stay 1:1).
- No committed automated test suite; the Playwright and REST audit scripts were run ad hoc and their results recorded in `AUDIT.md`.
- Expansion (*Shivering Isles*) flora and non-flora ingredients are out of scope.

## Data collection

The Oblivion lore dataset and the real-world counterpart dataset were collected by two delegated research agents (see `data/raw/oblivion-plants.json` and `data/raw/real-plants.json`) using UESP ingredient pages and the Wikipedia REST/Commons APIs. Every real-world image URL was verified HTTP 200 and processed to local WebP via `scripts/fetch-images.mjs`.

## Credits & disclaimer

- Ingredient data & in-game icons: [UESP — Oblivion: Ingredients](https://en.uesp.net/wiki/Oblivion:Ingredients)
- Real-world photographs: Wikimedia Commons via Wikipedia; individual authors and licences are credited on each card.
- *The Elder Scrolls IV: Oblivion* © Bethesda Softworks. This is an unofficial, non-commercial fan project.
