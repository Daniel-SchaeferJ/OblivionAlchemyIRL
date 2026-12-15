# Audit — Security, Responsiveness, UX & Accessibility

_Last run: 2026-12-15, locally against the production build (`next start`) with the live Supabase project; re-run after each deploy._

## 1. Security audit

### 1.1 Authentication
- Real Supabase Auth email/password (`signUp`, `signInWithPassword`, `signOut`) — no demo logins, no hardcoded users, no mocked auth.
- Sessions managed by `@supabase/ssr` browser client over the public anon key; tokens stored by Supabase's client.
- Client-side validation before calls (email shape, password ≥ 6 chars) and mapped, non-leaky error messages. Raw Supabase errors are never rendered verbatim except as a safe fallback.
- Sign-up modal handles the email-confirmation case explicitly instead of failing silently.

### 1.2 Database access control (RLS + grants) — **verified with live tokens**

Tested with the anon key, an authenticated user token A, a second authenticated user token B, and the table grants from `supabase/migrations/0001_init.sql`.

| # | Check | Expected | Result |
|---|---|---|---|
| 1 | Anon reads `plants` | 200 | ✅ 200 |
| 2 | Anon inserts into `plants` | denied | ✅ 401 |
| 3 | Authenticated user inserts into `plants` | denied | ✅ 403 |
| 4 | Anon reads `favorites` | denied | ✅ 401 (no grant) |
| 5 | Anon inserts into `favorites` | denied | ✅ 401 |
| 6 | User A inserts own favorite | allowed | ✅ 201 |
| 7 | User B reads favorites | sees only own (none) | ✅ 200 `[]` |
| 8 | User B inserts own favorite | allowed | ✅ 201 |
| 9 | User B inserts favorite with `user_id = A` | denied by RLS `WITH CHECK` | ✅ 403 (`new row violates row-level security policy`) |
| 10 | User B deletes user A's favorite | affects 0 rows | ✅ 204, A's row still present |
| 11 | User A updates a favorite | denied | ✅ 403 `permission denied for table favorites` (no UPDATE grant/policy) |
| 12 | Duplicate favorite | rejected | ✅ 409 (primary key) |
| 13 | Favorite with unknown plant slug | rejected | ✅ 409 (foreign key) |

**13/13 checks pass.** (A filter-less `PATCH` returns PostgREST 400 `UPDATE requires a WHERE clause`; adding the filter shows the intended 403.)

Design notes:
- `favorites` rows are immutable (insert/delete only). Ownership is enforced twice: `auth.uid() = user_id` in every policy, and `revoke all` followed by explicit per-role grants.
- `plants` is read-only for API roles; it is seeded out-of-band by the owner connection.
- Foreign keys cascade on user deletion and plant deletion.
- Schema: `supabase/migrations/0001_init.sql` (idempotent; applied via `scripts/seed.mjs`).

### 1.3 Secrets & client bundle
- `.env.local` is git-ignored (`.env*`), as are `.vercel`. No secret values exist in the repository or git history.
- Built client bundle (`.next/static`) scanned: **service-role key absent**; only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are embedded (intended — the anon key is a public identifier protected by RLS).
- No server code ever ships the service-role key to the browser; the only server-side use was the owner-run seed script.
- Production env vars are managed in Vercel (injected by the Supabase Marketplace integration).

### 1.4 Source scan
- No `dangerouslySetInnerHTML`, `eval(`, `innerHTML`, or dynamic HTML injection in application code.
- All database access goes through supabase-js query builders (parameterised PostgREST calls); no string-built SQL in the client.
- External links (`Wikipedia ↗`, UESP) use `rel="noopener noreferrer"` and `target="_blank"`.

### 1.5 HTTP security headers (verified with `curl -I` on the production build)

| Header | Value |
|---|---|
| `Content-Security-Policy` | `default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' https://*.supabase.co wss://*.supabase.co; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'` |
| `X-Content-Type-Options` | `nosniff` |
| `X-Frame-Options` | `DENY` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=(), browsing-topics=()` |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains; preload` |
| `X-Powered-By` | removed (`poweredByHeader: false`) |

Note: `'unsafe-inline'` is required for Next.js's inline hydration scripts/style attributes; `'unsafe-eval'` is only added in development and is absent from production. A nonce-based CSP (middleware) would remove `'unsafe-inline'` but adds complexity not warranted for this app; Supabase is the only allowed third-party origin.

### 1.6 Dependency audit
- `npm audit --omit=dev`: **0 vulnerabilities** (last run 2026-12-15).
- No unused scaffold assets shipped (default SVGs/favicon removed).

### 1.7 Accepted risks / follow-ups
- Email confirmation is ON in the Supabase project until the dashboard toggle is flipped (product decision, not a vulnerability). Supabase's built-in rate limits protect sign-up/sign-in.
- No CAPTCHA/bot protection on sign-up (Supabase defaults apply).
- Client-side error message for network failure is generic; no telemetry/error reporting configured.
- The anon key is public by design; all authorization relies on RLS, which was verified above.
- Exposure of the Vercel/GitHub tokens used during development is a process risk — rotate any key shared in chat.

## 2. Responsiveness audit

Checked with a Playwright Chromium script at three viewports against the production build; screenshots reviewed manually.

| Viewport | Horizontal overflow | Cards rendered | Console errors | Notes |
|---|---|---|---|---|
| Desktop 1440×1000 | 0 px | 72 | 0 | 4-column grid |
| Tablet 768×1024 | 0 px | 72 | 0 | 2-column grid |
| Mobile 390×844 (DPR 2, touch) | 0 px | 72 | 0 | 1-column grid |

Fixes made after reviewing screenshots:
- Mobile header: brand and auth buttons no longer wrap mid-word — tightened type/tracking, `whitespace-nowrap` on actions.
- Hero stat label no longer hyphen-breaks awkwardly on mobile (shorter labels on `<sm`, full labels on `sm+`).
- Back-of-card text: `line-clamp` made responsive (`line-clamp-3` on mobile, `line-clamp-2` at `sm+`) so long looks/qualities sentences never collide with the footer on narrower cards.
- Grid uses fluid `1 / 2 / 3 / 4` columns at `base / sm / lg / xl`.

## 3. Interaction & UX audit (Playwright end-to-end)

All steps executed in a real browser against the production build + live Supabase, using a confirmed test account (deleted after testing):

| Step | Result |
|---|---|
| Anonymous clicks a heart on a card | ✅ Auth modal opens with context message ("Sign in to save favorites to your grimoire.") |
| Sign in from that modal | ✅ Modal closes; favorite auto-completes — header count becomes **1**, heart turns filled, label changes to "Remove … from your favorites" |
| Reload page | ✅ Favorite persisted (count 1, heart filled) |
| Toggle **My grimoire** | ✅ Shows only the favorited card ("Showing 1 of 72 specimens · favorites only") |
| Unfavorite from grimoire view | ✅ Count 0; empty state "Your grimoire is empty" with "Browse all specimens" CTA |
| Search "nightshade" | ✅ 1 card, summary "Showing 1 of 72 specimens" |
| Fuzzy search `ninroot` / `nirnrot` / `nirroot` / `NIRNROOT` | ✅ Each returns exactly **Nirnroot** (1 of 72, summary shows the query) |
| Fuzzy search `lavnder` → Lavender, `wormwoood` → Wormwood | ✅ 1 result each |
| Multi-word search `restore fatigue` | ✅ 29 cards (AND across tokens, phrase bonus) |
| Search `dragon tongue` | ✅ 1 card — Dragon's Tongue (punctuation normalized) |
| Search `zzzzqqqq` | ✅ 0 results with empty state copy |
| Submitting auth shows busy state | ✅ Button text becomes "Signing in…" / "Creating account…", `aria-busy="true"`, spinner |
| Effect filter "Restore Fatigue" | ✅ 24 cards, summary "Showing 24 of 72 specimens · effect: Restore Fatigue" |
| Clear filters | ✅ Returns to 72 cards |
| Sign out | ✅ Header returns to Sign in / Create account; favorites filter resets |
| Card flip (mouse) | ✅ `aria-pressed` flips; back face + "Wikipedia ↗" link becomes active only when flipped |
| Card flip (keyboard `Enter`) | ✅ Flips back; `aria-pressed` false |
| Auth modal close (`Esc`) | ✅ Closes |
| Auth modal close (`X` button) | ✅ Closes — fixed a stacking bug where the dialog content painted over the `X` button and intercepted clicks (`z-10` added) |
| Auth modal close (click backdrop) | ✅ Closes |
| Flip a card, reload page | ✅ Card is restored flipped from `localStorage` (`oblivion-alchemy-flipped-v1`), photo served from cache; flipping back removes it |
| Hover/focus a card | ✅ Real-world photo is preloaded into the browser cache before the flip |
| Potions? trigger visibility | ✅ `aria-hidden="true"` and `tabIndex=-1` on the unflipped card; becomes visible and keyboard-focusable (`aria-haspopup="dialog"`) once flipped |
| Click Potions? on flipped card | ✅ Native `<dialog>` expands into the larger potions card (Alkanet: 4 potion effects, 15 partner chips, quick mix lines, stats pills); page scroll locked |
| Click a partner chip | ✅ Dialog switches to that partner's potion info, Back button appears and returns to the previous ingredient |
| Potions dialog keyboard | ✅ Opens via Tab → Enter; focus lands on close button; Tab/Shift+Tab cycles inside the dialog without escaping; Esc closes; focus returns to the Potions? button |
| Potions dialog close paths | ✅ Esc, X button, and backdrop click all close it; body scroll restored |
| Nirnroot (no flora partners) | ✅ Amber banner explains no codex flora shares its effects; each of 4 effects shows a no-combination note; stats show "4 unique in this codex" |
| "How mixing works in Oblivion" disclosure | ✅ `<details>` expands with UESP-sourced mechanics note and source link |
| Sign-up form validation | ✅ Client-side email/password checks; server errors mapped to friendly copy |

Bug found and fixed during the audit:
- **Pending-favorite race** — after signing in from an anonymous heart click, the initial favorites fetch could overwrite the optimistic favorite; the row was in the DB but the UI showed 0 until reload. Fixed with a `favoritesLoadedFor` guard so the pending favorite is applied only after the user's favorites have finished loading. Re-tested: count becomes **1** immediately.

## 4. Accessibility checklist

- Semantic landmarks: `header`, `main`, `section`, `footer`; single `h1`; card titles `h2`.
- Card flip target is a real overlay `<button>` covering the card, with `aria-pressed` and an `aria-label` describing the action in both states; native keyboard support (`Enter` / `Space`) comes for free. The card faces are `aria-hidden` when turned away, so assistive tech only reads the visible side. Favorite button, flip button and Wikipedia link are **siblings** (no nested interactives); the Wikipedia link is removed from tab order when the card is face-down.
- **Automated axe-core audit** (run against the page, flipped state, and auth modal) now reports **0 violations**. It previously flagged two serious issues, both fixed: (1) `label-content-name-mismatch` on the old `role="button"` card wrapper — solved by moving the control to the invisible overlay `<button>` so the card's visible text is no longer a widget label; (2) `color-contrast` on the modal footnote (`text-parchment/35` → `/55`).
- Auth dialog: `role="dialog"`, `aria-modal="true"`, labelled by heading, Esc to close, backdrop click, focus moved to the email field on open, `X` button has an accessible name.
- Form inputs have explicit `<label>`s, correct `autoComplete` hints, show/hide password button with `aria-label`, error and info regions use `role="alert"` / `role="status"`.
- Search, effect select and favorites toggle have labels (`sr-only`) and `aria-pressed` where applicable; result count uses `aria-live="polite"`; toast is `role="status"`.
- All images have descriptive `alt` text; decorative glyphs are `aria-hidden="true"`.
- Visible `focus-visible` rings (gold) throughout; color is never the only cue.
- `prefers-reduced-motion: reduce` disables card entrance animation, spin animation and flip transition, and switches smooth scrolling off.
- Potions dialog uses a native `<dialog>` opened with `showModal()`: modal semantics, `aria-labelledby`/`aria-describedby`, auto-focused close button, explicit Tab/Shift+Tab focus wrap inside the dialog, Escape/backdrop/X close, focus restored to the trigger button, and body scroll lock while open. Partner chips are real buttons with descriptive `aria-label`s; effect pills reuse the semantic colour tokens. Axe-core reports **0 violations** with the dialog open at 1440, 768, 390 and 320 px.
- Touch targets ≥ 36–40 px on interactive controls; layout is touch-friendly at 390 px. At very narrow widths (< 360 px) the header brand wordmark collapses to its sigil so the auth buttons fit without overflow.

## 5. Performance & presentation

- **Search robustness:** `lib/search.ts` normalizes text (lowercase, diacritics, punctuation), scores each query token per field (name 10, counterpart 8, scientific 7, effects 6, description/reasoning 3) with exact/token/prefix/includes tiers and bounded Levenshtein typo tolerance (1 edit for 4–6 letter tokens, 2 edits for 7+), requires every token to match (AND), adds a phrase bonus, and sorts by relevance then name.
- **Auth latency:** measured in-page on the production build: click → `/auth/v1/token` request starts within 0 ms; token response (Supabase password verification + network) ≈315 ms; modal closes 9 ms later. Improvements applied: `<link rel="preconnect">` + `dns-prefetch` to the Supabase origin, a warmed `/auth/v1/health` fetch at page load / modal open (reuses TLS connection: connection time 0 ms on the token request, and no 401 console noise since it sends the anon `apikey`), and replacing `@supabase/ssr` cookie storage with `@supabase/supabase-js` `localStorage` persistence + `detectSessionInUrl: false`. Wait time beyond the network is rendered as an explicit busy state.
- All pages statically prerendered (`/`, `/_not-found`, `/icon.svg`).
- Real-world photos pre-optimised from source (often 1280–1920 px) to 900 px WebP (≈9.3 MB total for 72 images) and served through `next/image` with responsive `sizes`; first four card icons are prioritised.
- In-game icons rendered at native 48 px inside a 96 px ornate frame so 48 px assets are not upscaled.
- Fonts (Cinzel + Spectral) loaded via `next/font` with `display: swap` and CSS variables.
- `metadata` includes title, description, keywords and Open Graph basics.

## 6. Reproduce the audits

```bash
npm run build && npm run start          # http://localhost:3000
# headers
curl -sI http://localhost:3000/ | grep -iE 'content-security|x-frame|x-content|referrer|permissions|strict-transport'

# RLS checks (replace tokens; use the anon key and two signed-in users)
#   anon GET  /rest/v1/favorites           -> 401
#   anon POST /rest/v1/plants              -> 401
#   user A POST /rest/v1/favorites (own)   -> 201
#   user B GET  /rest/v1/favorites         -> [] (does not see A's)
#   user B POST /rest/v1/favorites (A id)  -> 403 RLS violation
#   user B DELETE /rest/v1/favorites?user_id=eq.<A> -> 204, A's row survives
#   user A PATCH /rest/v1/favorites?user_id=eq.<A>  -> 403 permission denied
```

Playwright scripts used for the interaction and responsive checks were run ad hoc during the build; results are recorded in sections 2–4 above.

## 7. Deployed verification (Vercel)

Auto-deploy from `main` via the Vercel GitHub integration was confirmed: the `docs:` commit produced a production deployment that reached `READY` and was served at https://oblivionalcemyirl.vercel.app.

Against the deployed URL:

- `HTTP/2 200`, CSP and all security headers present (identical to the local production build), title/OG metadata correct.
- Playwright at 1440×1000 and 390×844: **72 cards**, zero horizontal overflow (`scrollWidth === innerWidth`), zero console errors; card flip works (`aria-pressed` → true), search works (1 result for "lavender").
- Auth + favorites against the deployed app with the live Supabase project: anonymous heart click opens the modal → sign in → header shows the user email and **1 favorites**, heart is filled; after a hard reload the favorite is still there; sign out returns to the signed-out header.
- Sign-up probe returned Supabase's **429 rate limit** ("Too many attempts — please wait a moment and try again.") after the test accounts were created in quick succession — this confirms Supabase's built-in auth rate limiting is active and that the UI surfaces it gracefully. The browser console recorded the expected 429 network entry for that failed request.
- Test accounts (`reviewer…`, `intruder…`, `prodprobe…`, `probe…`, `deploycheck…`, `prodcheck…`) and their favorites were deleted after testing; the project has **0 users** left.
- **Email confirmation is OFF** (`mailer_autoconfirm: true` verified via `/auth/v1/settings`). Re-tested the full new-user journey on the deployed site: Create account → modal closes immediately, header shows the new email, toast "Welcome to the guild — your grimoire is ready." → favorite a card (count 1, heart filled) → hard reload (favorite persists) → My grimoire ("Showing 1 of 72 specimens · favorites only") → sign out (header returns to Sign in / Create account). Zero console errors.
- A second post-fix deployment was verified at 1440/768/390 px: 72 cards, zero overflow, flipped state works via the new overlay button, **0 axe violations**, 0 console errors.
- Post-change deployment (`feat: typo-tolerant fuzzy search and faster auth handshake` + `fix(header): eliminate 3px horizontal overflow at 390px`) verified on https://oblivionalcemyirl.vercel.app:
  - 1440 / 768 / 390 px: **72 cards**, **0 px horizontal overflow**, **0 console errors**; header overflow fix confirmed at 390 px (anonymous and signed-in).
  - Deployed search: `ninroot`, `nirnrot`, `lavnder`, `wormwoood`, `dragon tongue` each returned the intended 1 result; `restore fatigue` returned 29; `zzzzqqqq` returned 0 with empty state. `ninroot` → **Nirnroot** (flip label confirms the specimen).
  - Deployed axe-core: **0 violations**; `<link rel="preconnect">` present for the Supabase origin.
  - Deployed auth: Create account (~0.9 s Playwright wall time incl. click overhead; in-page network ≈0.3 s) → signed in immediately, header shows email; favorite → 1 favorites; reload → favorite persists; sign out → sign in again (~0.9 s wall) with "Signing in…" busy label; 0 console errors. Test QA accounts deleted afterwards (only the owner's account remains).

## 8. Caching, rate limiting & abuse protection

### 8.1 Caching

| Surface | Result |
|---|---|
| Prerendered HTML | `Cache-Control: s-maxage=31536000` with `x-nextjs-cache: HIT` on repeat requests |
| `/images/real/*.webp`, `/images/oblivion/*.png` | `Cache-Control: public, max-age=31536000, immutable` (verified locally and on Vercel) |
| `/_next/static/*` | Next.js default immutable hashed assets |
| Card flip state | Persisted per browser in `localStorage` (`oblivion-alchemy-flipped-v1`); restored on reload so previously opened cards render flipped immediately |
| Card photo warm-up | `preloadRealImage()` creates/decodes the image on hover, focus, touch or flip; combined with immutable caching, repeat flips/revisits are instant |

### 8.2 Abuse protection / DDoS detection

**Platform (Vercel):**
- Vercel Firewall was enabled and a custom per-IP rate-limit rule was configured via API and tested (initially 120 req/60 s, raised to 600 req/60 s after finding a single page view legitimately fetches up to 72 photos + 72 icons). Hobby rejects OWASP/bot rulesets and extra rules with `402 payment_required`.
- **Important finding:** after a deliberate 40-request burst test, Vercel's Security Checkpoint challenge (`x-vercel-mitigated: challenge`, "Failed to verify your browser") began failing for the shared test IP — including a real browser — locking normal visitors out. The custom rule was removed and the project firewall disabled via API; the site immediately returned `200` again and Vercel's always-on baseline DDoS mitigation remains active. A distributed rate-limit rule can be re-added on Vercel Pro WAF or replaced with Upstash Redis (`@upstash/ratelimit`).

**Application guard (`proxy.ts`, Next.js 16 Proxy):**
- Probe paths (`.env`, `.git`, `wp-admin`, `wp-login`, `phpmyadmin`, `vendor/`, `actuator`, `cgi-bin`, `*.php`, etc.) → **403**, escalating block.
- Known vulnerability-scanner user agents (`sqlmap`, `nikto`, `nmap`, `masscan`, `acunetix`, `nucleus`, …) → **403**, escalating block.
- Per-IP burst limit **25 requests / 10 s** and sustained limit **90 requests / 60 s** → **429** with `Retry-After`; repeat offenders escalate up to 15 minutes.
- Methods other than `GET`/`HEAD`/`OPTIONS` → **405** (the site has no write API).
- Responses carry `X-RateLimit-Limit` / `X-RateLimit-Remaining` headers; blocked responses are `Cache-Control: no-store`.
- State is an in-memory, size-bounded `Map` (max 5 000 IPs, stale entries swept) — it protects the instance it runs on and has no external dependency; the Vercel Firewall rule is the distributed layer. Upgrade path for multi-region distributed limiting: Upstash Redis (`@upstash/ratelimit`) or Vercel Pro WAF rules.

**Verified on production:** the Vercel Firewall rule blocked a 40-request parallel burst (403, `Retry-After`, security checkpoint), proving platform abuse detection worked — but the resulting challenge locked out the shared test IP until the rule and firewall were disabled, so they were removed. After removal, the site answered `200` again and the app-level guard headers (`X-RateLimit-Limit: 90`) are present on production. External fetch confirmed the site stayed reachable while the test IP was challenged.

**Verified locally (production build):** `GET /` → 200 with `x-ratelimit-limit: 90`; `/.env` → 403; `/wp-admin` → 403; `sqlmap/1.7` UA → 403; `POST /` → 405; 28 rapid requests from one IP → 200×25 then 429×3; a different IP still 200; image request carries `Cache-Control: public, max-age=31536000, immutable`.

## 9. Potions feature (delegated research + implementation)

- **Research delegation:** an agent researched UESP (`Oblivion:Alchemy`, `Alchemy Effects`, `Magical Effects`, `Nirnroot`) and produced `data/raw/potions.json` covering all 72 flora, 66 effects and 285 ingredient/effect entries, validated against `data/plants.json` (0 errors; partner lists verified to share the exact effect). A compact derived `data/potions.json` (effect descriptions/potion names + partner slug lists) ships with the app.
- **Verified data facts:** 71/72 flora have at least one compatible flora partner; Nirnroot's four Drain effects are unique among Oblivion ingredients (no flora partner); 8 effects are single-holder within the 72-flora codex (Drain Health, Drain Fatigue, Drain Agility, Drain Speed, Fortify Agility, Fortify Fatigue, Reflect Spell, Restore Willpower); most common is Restore Fatigue (24 flora).
- **UX:** Potions? sits opposite Wikipedia on the real-world card face; opens a larger native dialog-cards with per-effect potion names, descriptions, all compatible flora (icon chips), a quick 2-ingredient mix, clickable partner exploration with Back, stats pills, and a collapsible rules explainer. Zero console errors; responsive at 1440/768/390/320 with no horizontal overflow.
- **Performance pass (Potions dialog):** measured click → dialog open ≈ 20 ms and first paint ≈ 34 ms. Removed three sources of slowness: (1) partner/header icons now render as direct static `/images/oblivion/*.png` `<img>` elements (cached `immutable`) instead of going through the `/_next/image` optimizer for new 32/48 px variants — all 16 icons decode ≈ 80 ms after open instead of ≈ 203 ms before even on a warm localhost CDN, with far larger savings on Vercel cold image-optimization; (2) dropped `backdrop-filter: blur(8px)` and the heavy multi-layer shadow on the dialog/backdrop, which forced expensive compositing over the 72-card page, and shortened the entrance animation to 150 ms; (3) `data/potions.json` shrank from ~100 KB to ~13 KB by shipping only effect metadata + mechanics notes and deriving compatible partners from the already-bundled plant effects (validated identical to the delegated research output). `getPotionInfo` is cached per slug and the dialog memoizes lookups; card grid re-renders are skipped via `React.memo` with a stable callback.
