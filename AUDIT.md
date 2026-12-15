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
| `Cross-Origin-Opener-Policy` | `same-origin` |
| `Cross-Origin-Resource-Policy` | `same-origin` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=(), browsing-topics=()` |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains; preload` |
| `X-Powered-By` | removed (`poweredByHeader: false`) |

Note: `'unsafe-inline'` is required for Next.js's inline hydration scripts/style attributes; `'unsafe-eval'` is only added in development and is absent from production. A nonce-based CSP (middleware) would remove `'unsafe-inline'` but adds complexity not warranted for this app; Supabase is the only allowed third-party origin.

### 1.6 Dependency audit
- `npm audit` (full and `--omit=dev`): **0 vulnerabilities** (re-run 2026-12-15).
- `next` and `eslint-config-next` updated to **16.5.2**; unused `zod` dependency removed.
- `npm run lint`: **0 errors, 0 warnings**.
- No unused scaffold assets shipped (default SVGs/favicon removed).

### 1.7 Accepted risks / follow-ups
- Email confirmation is **OFF** (`mailer_autoconfirm: true`) as required by the product brief, and sign-up is open with no CAPTCHA configured; Supabase's built-in rate limits (429) apply. Before wider public launch, enable Supabase CAPTCHA (Turnstile/hCaptcha) and/or email confirmation.
- CSP keeps `'unsafe-inline'` for Next.js hydration scripts/styles (no `'unsafe-eval'` in production, no dangerous HTML sinks, no third-party scripts).
- Hobby-plan Vercel Firewall custom rules were removed after the Security Checkpoint challenge locked out legitimate shared-IP visitors; protection relies on Vercel's baseline DDoS mitigation plus the in-app `proxy.ts` guard. For distributed rate limiting, upgrade to Vercel Pro WAF or add Upstash Redis.
- No password-reset flow yet; no telemetry/error reporting configured.
- The anon key is public by design; all authorization relies on RLS, which was verified live.
- Rotate any Vercel/GitHub/Supabase API keys shared during development as a process hygiene step.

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


## 10. Fresh security & performance audit (post-Potions, 2026-12-15)

### 10.1 Security

| Check | Result |
|---|---|
| `npm audit` (prod + full) | ✅ 0 vulnerabilities |
| Dependencies | ✅ `next` / `eslint-config-next` updated 16.5.1 → 16.5.2; unused `zod` removed |
| Lint | ✅ `npm run lint` 0 errors / 0 warnings |
| Secret scan of built client output (188 files) | ✅ 0 hits for service-role key, secret key, JWT secret, Postgres password; only the intended `NEXT_PUBLIC_*` Supabase URL/anon/publishable keys are embedded |
| Git history / tracked files | ✅ No tokens (`vcp_`/`vck_`/`sb_secret_`) in history; `.env.local` untracked and gitignored |
| Vercel env audit | ✅ 18 encrypted vars; only 3 `NEXT_PUBLIC_*`; server secrets never referenced by client code |
| Unsafe sinks in source | ✅ No `dangerouslySetInnerHTML`, `innerHTML`, `eval(`, `new Function`, `document.write` |
| Source maps | ✅ None emitted in `.next/static` |
| External links (`target="_blank"`) | ✅ All 3 links include `rel="noopener noreferrer"` |
| Supabase Auth settings | ✅ Only `email` provider enabled; email confirmation off as required; login/sign-up protected by Supabase rate limits (429 observed earlier) |
| HTTP → HTTPS | ✅ 308 redirect to HTTPS |
| Security headers (prod + local) | ✅ CSP, nosniff, `X-Frame-Options: DENY`, COOP/CORP `same-origin`, strict referrer policy, Permissions-Policy, HSTS preload; no `X-Powered-By` (see §1.5) |
| App guard (`proxy.ts`) API/route tests (local, per-IP) | ✅ HEAD 200, OPTIONS 204, DELETE 405; probe paths (`.env`, `.env.local`, `.git/config`, `wp-login.php`, `xmlrpc.php`, `config.json`, `index.php`, `vendor/autoload.php`, `actuator/health`, `.aws/credentials`) → 403; trailing-slash variants 308 → 403; scanner UAs (sqlmap, Nikto, nmap, masscan, Acunetix) → 403; normal `curl` UA 200; burst 25×200 then 429 `Retry-After: 60` |
| App guard on production | ✅ `sqlmap` UA → 403; `/.env` → 403, immediate follow-up from same IP → 429 with `Retry-After: 120` (escalation) |

**Live RLS & grant matrix (anon key + two fresh temp users, deleted afterwards — 18/18 PASS):**
anon reads plants 200 · anon reads favorites 401 · anon writes plants 401 · authenticated writes plants 403 · user A inserts own favorite 201 · user B sees `[]` of A · user B inserts favorite for A 403 (RLS) · user B delete of A row is a no-op (A's row survives) · favorites PATCH 403 (no UPDATE grant/policy) · duplicate favorite 409 · nonexistent plant FK 409 · user A deletes own favorite 204 · anon writes favorites 401 · plants columns contain no sensitive fields · temp audit users cleaned (only owner account remains) · `mailer_autoconfirm: true` · only email provider enabled.

### 10.2 Performance (production, 1440×1000, cold cache, CDP)

**Issue found & fixed in this audit:** every card previously mounted its hidden back-face real-world photo (Next.js `<Image>`) on initial load, so the first viewport downloaded 32 hidden photos. Back photos now mount only on hover/focus/touch/flip (or when restored from the flip cache), while the flip animation still shows a loaded image.

| Metric | Before fix (local measurement) | After fix (production) |
|---|---|---|
| Requests on initial load | 76 | **44** (−42%) |
| Transfer size | 1,190 KB | **423 KB** (−64%) |
| Decoded bytes | 1,818 KB | **1,055 KB** (−42%) |
| Hidden back-face photos loaded up front | 32 (774 KB) | **0 (0 KB)** |
| `/ _next/image` requests | 60 | 28 (visible front icons only, 42 KB) |
| JS transfer / decoded | 233 KB / 830 KB (6 files) | 240 KB / 830 KB (6 files; largest chunks 102 / 72 / 50 KB br) |
| CSS | 12 KB | 12 KB |
| Fonts | 130 KB (8 woff2) | 130 KB (8 woff2) |
| HTML | — | 30.5 KB Brotli (740 KB identity) |
| TTFB / FCP / LCP | 63 / 288 / 288 ms (localhost) | **58 / 560 / 560 ms** |
| CLS | 0.0004 | **0.0004** |
| Long tasks | 1 (86 ms local) | 1 (63 ms) |
| CDN cache | — | HTML `x-vercel-cache: HIT`; images `public, max-age=31536000, immutable` |
| Potions dialog open | — | 18 ms click → open, 33 ms → first paint; 0 optimizer requests |

**Post-deploy functional smoke on production:** lazy back-face photo loads on hover/flip/keyboard/reload; Potions dialog opens, partner navigation, Esc/X/backdrop close, focus returns, 0 axe violations, 0 console errors, 0 horizontal overflow at 390 / 768 / 1440.

**Recommendations (not blocking):**
- Fonts are now the largest static asset class (130 KB / 8 files); trim unused Spectral/Cinzel weights or subset italic only where used if further savings are needed.
- HTML payload is 740 KB raw (30.5 KB Brotli) because the RSC payload carries the full 72-plant dataset; slice/stream card data if the catalogue grows substantially.
- Re-enable distributed rate limiting (Vercel Pro WAF or Upstash Redis) and Supabase CAPTCHA before a wide public launch.
- Add Lighthouse CI / automated Playwright checks to catch regressions in bundle size, LCP, CLS and a11y.

## 11. Dual-sided Potions card: Oblivion potions + real-world uses (2026-12-15)

**Requirement:** the **Potions?** tab must exist on both sides of the card. Front/Oblivion side keeps the existing behaviour (potion effects + compatible combinations); back/real-world side opens the same style of expanded card describing the real-life usages/potions of the real-world counterpart.

### 11.1 Research (delegated) & data validation

- Delegated research agent produced `data/raw/real-uses.json`: 72/72 ingredients matched to `data/plants.json` slugs and real common/scientific names (0 mismatches), 271 real-world uses across 7 categories (Culinary, Herbal & traditional, Fragrance, Dye & craft, Industrial, Ornamental, Other), `summary` for every ingredient, `traditionalPotions` for 62/72, `safety` notes for 52/72, 90 verified source URLs, and a top-level educational disclaimer.
- `data/real-uses.json` (runtime copy, minified ~81 KB) + `lib/real-uses.ts` expose typed `getRealUses(slug)` (cached) and category pill tones. Validation confirmed 0 missing slugs, 0 empty use lists, 0 entries without sources.

### 11.2 Implementation

- `components/plant-card.tsx`: two Potions? triggers — front trigger active only when unflipped (opens side `oblivion`), back trigger active only when flipped (opens side `real`, opposite Wikipedia). Each has `aria-hidden`/`tabIndex` toggling with flip state, `aria-haspopup="dialog"`, and an accessible name that starts with the visible text ("Potions? — …"). On the Oblivion face, the "Tap to cross into the real world" flip hint shares the bottom row with Potions? (button left, hint right-aligned with matching 12 px inset and centre line), while the stats sit above; verified no overlap from 320 to 1440 px.
- `components/grimoire.tsx`: dialog state tracks `{ slug, side }`.
- `components/potion-dialog.tsx`: same native `<dialog>` shell, focus trap, scroll lock, Esc/X/backdrop close and focus return for both modes. Real mode shows the counterpart photo, common + scientific name, "In Oblivion this is …" cross-reference, summary, stats pills, a prominent **Safety note** banner when present, use cards with category pills, a **Traditional preparations & potions** panel, and a collapsible "About these notes & sources" section with the disclaimer and source links. Header eyebrow tracking reduced on small screens so it stays on one line on mobile.

### 11.3 Verification (Playwright, local production build)

| Check | Result |
|---|---|
| Front Potions? | ✅ Visible/active only on unflipped card; opens `data-side="oblivion"` with Oblivion name, partner chips, UESP link; partner navigation + Back works |
| Back Potions? | ✅ Active only when flipped; opens `data-side="real"` with real common name (e.g. Foxglove), summary, 4 use cards, Safety note, Traditional preparations, 2 sources |
| Other plants | ✅ Nirnroot ↔ Sweet flag shows 4 uses, safety + traditional preparations; data spot-check across 72 entries |
| Keyboard & focus | ✅ Focus lands on close button; 25–30 Tab presses stay inside dialog in both modes; Esc and X close; focus returns to the exact trigger (front or back) |
| Accessibility | ✅ axe-core **0 violations** on the page and with the real-world dialog open; accessible names include visible "Potions?" text |
| Console | ✅ 0 console/page errors |
| Responsiveness | ✅ 0 horizontal overflow at 1440, 390 and 320 px; dialog bounded (390: 367×803 in 844 viewport; 320: 301×670 in 700 viewport) |
| Performance | ✅ Real-world dialog click → open ≈ 69 ms local (first open, cold component); reuses cached immutable card photo + static dialog shell; Oblivion dialog ≈ 81 ms; 0 optimizer requests |
| Lint / build | ✅ `npm run lint` 0 errors/0 warnings; `npm run build` succeeds |
