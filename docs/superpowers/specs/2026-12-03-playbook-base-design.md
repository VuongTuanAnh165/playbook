# Design Spec: Playbook 7v7 Women's Tactical Board — V1 Base

Status: approved-by-user-approach-1 (pending final plan review before coding)
Date: 2026-12-03
Target Platform: Vercel (`https://playbook-navy-tau.vercel.app/`)

---

## 1. Objective & Scope

Build the foundational V1 base of a Vietnamese football tactics web application designed for women's 7-a-side teams ("chiến thuật đá bóng 7 người cho các chị em").

### Core Capabilities (V1 Base)
1. **Main Tactical Pitch (`/`)**:
   - Displays a horizontal 7v7 football pitch (attacking left → right) with the fixed **`2-1-2-1`** formation (`GK`, `LCB`, `RCB`, `CM`, `LAM`, `RAM`, `ST`).
   - Static player placement on the 7 slots using percentage coordinates (`x`, `y`) structured to support future tactical movement animations without rewriting the pitch.
   - Clicking any assigned player on the pitch opens a **Player Detail Modal** showing portrait, jersey number, preferred vs assigned position, dominant foot, strengths, and role/bio description.
   - Clicking an empty slot guides the user to `/setup` to assign a player.
2. **Configuration & Lineup Screen (`/setup`)**:
   - **Add Player Form (Open to all visitors)**: Name/nickname, jersey number, preferred position (`GK | CB | CM | AM | ST`), portrait (local image upload auto-cropped/compressed in-browser to `<= 35KB` WebP/JPEG, optional `https://` URL, or automatic initials badge), dominant foot (`right | left | both`), strength tags, and bio/tactical note with an optional **"Gợi ý bằng AI"** button.
   - **Lineup Assignment (Open to all visitors)**: Assign/swap/clear any registered player from the shared team roster (e.g., 20+ players) into the 7 fixed `2-1-2-1` slots and persist the shared active lineup to Firestore.
   - **Admin Mode (`ADMIN_SECRET_KEY`)**: Optional unlock modal/panel verifying `ADMIN_SECRET_KEY` server-side so authorized captains/admins can edit or delete existing players without exposing destructive actions publicly.
3. **Vercel-Safe Persistence, Caching & AI Fallback**:
   - **Firestore Namespacing**: All collections prefixed with `playbook_` (`playbook_players`, `playbook_config`, `playbook_ai_cache`) to isolate data from any other app sharing the Firebase project.
   - **3-Tier Read Caching**: Client `localStorage` + `useState` cache → Versioned Vercel Edge HTTP Cache (`GET /api/meta` + `GET /api/squad?v={version}`) → Warm Nitro in-memory cache + Firestore single-doc meta versioning (`playbook_config/meta`).
   - **Server-Side AI Fallback Chain**: `Gemini → Groq → OpenRouter` with strict per-provider timeouts (`3000ms`, `3000ms`, `3500ms`) and Firestore response caching. Never blocks player creation if all AI providers fail.

### Out of Scope (Deferred to V2+)
- Dynamic tactical movement animations / multi-step playbooks (`phases` / `keyframes`).
- Switching formations away from `2-1-2-1`.
- Individual player login accounts / Firebase Auth.
- Cloudflare Turnstile enforcement (env currently holds test keys).
- Direct Firebase Storage uploads (kept optional/deferred because Firebase Storage enablement on the target project is unconfirmed).

---

## 2. Architecture & Data Model

### Tech Stack
- **Framework**: Nuxt `^4.7.1`, Vue `^3.5.46`, TypeScript (existing workspace).
- **Styling & Icons**: `tailwindcss` + `@tailwindcss/vite` (Tailwind CSS v4 via Vite plugin), inline crisp SVG icons (no emoji as UI icons).
- **Typography**: Google Fonts `Be Vietnam Pro` (UI/body, Vietnamese diacritics) + `Barlow Condensed` (jersey numbers & tactical headlines) loaded via `nuxt.config.ts` `app.head.link`.
- **Backend / Database**: Nuxt Nitro `server/api/` routes + `firebase-admin` (modular `firebase-admin/app` & `firebase-admin/firestore` for Vercel ESM compatibility) + `zod` boundary validation.
- **Testing**: `vitest`, `@vue/test-utils`, `happy-dom` (unit tests, server handler/cache/AI fallback tests with injected mock store, and Vue component tests).

### Firestore Collections (Strictly Namespaced)
1. `playbook_players/{playerId}`:
   - `id: string`
   - `name: string` (2–40 chars)
   - `nickname?: string` (0–25 chars)
   - `number: number` (integer 1–99; duplicates across the squad allowed so casual registration never blocks)
   - `preferredPosition: 'GK' | 'CB' | 'CM' | 'AM' | 'ST'`
   - `dominantFoot: 'right' | 'left' | 'both'`
   - `strengths: string[]` (0–4 selected tags from curated list)
   - `bio: string` (0–350 chars)
   - `avatar: string` (empty string `""`, validated `https://` URL ≤ 500 chars, or `data:image/(webp|jpeg|png);base64,...` ≤ 48,000 chars)
   - `createdAt: string` (ISO-8601)
   - `updatedAt: string` (ISO-8601)
2. `playbook_config/lineup`:
   - `slots: Record<'GK' | 'LCB' | 'RCB' | 'CM' | 'LAM' | 'RAM' | 'ST', string | null>` (stores `playerId` or `null`)
   - `updatedAt: string`
3. `playbook_config/meta`:
   - `version: number` (monotonically incremented via Firestore transaction on every write)
   - `updatedAt: string`
4. `playbook_ai_cache/{promptHash}`:
   - `bio: string`
   - `provider: 'gemini' | 'groq' | 'openrouter'`
   - `createdAt: string`
   - `expiresAt: number` (epoch ms, 7-day TTL)

### Formation Constant (`2-1-2-1`, Left-to-Right Attack)
Percentage coordinates `(x, y)` on a `1000 × 620` SVG pitch (`0..100`):
- `GK`: `(10, 50)` — Thủ môn
- `LCB`: `(29, 28)` — Trung vệ trái
- `RCB`: `(29, 72)` — Trung vệ phải
- `CM`: `(50, 50)` — Tiền vệ trung tâm
- `LAM`: `(71, 27)` — Tiền vệ công trái
- `RAM`: `(71, 73)` — Tiền vệ công phải
- `ST`: `(88, 50)` — Tiền đạo cắm

---

## 3. Caching & Vercel Serverless Strategy

Because Vercel Serverless instances do not share RAM across containers or cold starts, caching relies on **version-keyed HTTP Edge caching + client `localStorage`**, backed by a **1-doc version check**:
1. `GET /api/meta`:
   - Warm instance cache TTL = `3s`. On miss, reads `playbook_config/meta` (1 Firestore read; initializes `version = 1` + empty lineup doc if missing).
   - Header on `200 OK` only: `Cache-Control: public, max-age=0, s-maxage=5, stale-while-revalidate=15`.
2. `GET /api/squad`:
   - Optional `?v=<number>` query param.
   - Only when `?v` **strictly equals** the current server `meta.version`: Header `Cache-Control: public, max-age=60, s-maxage=86400, stale-while-revalidate=3600` and `ETag: "v<version>"` (served from Vercel Edge CDN globally without hitting Firestore). If `?v` is stale or mismatched, respond with current snapshot and `Cache-Control: no-store` so wrong versions are never cached on Edge.
   - Without `?v` (SSR initial request): Warm instance cache TTL = `15s`, header `Cache-Control: public, max-age=0, s-maxage=5, stale-while-revalidate=15`.
   - Never emit `s-maxage` on 4xx/5xx error responses.
3. **Write-Through Response & Client Cache**:
   - `POST /api/players`, `PATCH /api/players/[id]`, `DELETE /api/players/[id]`, `PUT /api/lineup` each run a Firestore transaction that mutates data + increments `playbook_config/meta.version`, refreshes warm memory cache, and returns the updated `{ version, updatedAt, lineup, players }` bundle so the editing client updates `localStorage` and UI immediately without waiting for Edge cache expiry.
   - On client hydration, if `localStorage` holds a newer `version` than SSR payload (e.g., user just edited and refreshed), prefer the newer `version` locally and reconcile silently against `GET /api/meta`.

---

## 4. API Contracts & Error Format

All error responses return uniform shape via Nuxt `createError`:
`{ statusCode, statusMessage, data: { code, message, details? } }`

- `GET /api/meta` → `{ version: number, updatedAt: string }`
- `GET /api/squad` → `{ version: number, updatedAt: string, lineup: LineupSlots, players: Player[] }` (players sorted ascending by `number`, then Vietnamese locale `name`)
- `POST /api/players` → creates player + increments version → returns `{ player: Player, squad: SquadSnapshot }` (`201`)
- `PUT /api/lineup` → validates all non-null slot IDs exist in `playbook_players` + ensures no duplicate `playerId` across two slots + saves + increments version → returns `SquadSnapshot` (`200`)
- `POST /api/admin/verify` → validates `ADMIN_SECRET_KEY` using `crypto.timingSafeEqual` (rejects with `503` if server key is unset/empty) → returns `{ valid: true }` (`200`) or `401`; client keeps verified admin key in `sessionStorage` only
- `PATCH /api/players/[id]` *(requires `x-admin-key` header)* → updates player + increments version → returns `{ player: Player, squad: SquadSnapshot }` (`200`)
- `DELETE /api/players/[id]` *(requires `x-admin-key` header)* → deletes player + clears player from any assigned slot in `lineup` atomically + increments version → returns `SquadSnapshot` (`200`)
- `POST /api/ai/player-bio` → generates 1–2 concise Vietnamese tactical sentences (`10..350 chars`) using `Gemini (3000ms timeout)` → `Groq (2500ms timeout, llama-3.1-8b-instant / llama-3.3-70b-versatile)` → `OpenRouter (3000ms timeout)` fallback chain (total worst-case `<= 8.5s`, staying safely inside Vercel Hobby's 10s limit) + caches result in `playbook_ai_cache` → returns `{ bio: string, provider: string, cached: boolean }` (`200`, or `503` with friendly non-blocking message if all providers fail).

---

## 5. UI/UX & Accessibility Contract

- **Palette & Contrast**: Stadium turf emerald (`#0F5132` / `#15803D`) with crisp white pitch markings (`#FFFFFF`), off-white app canvas (`#F8FAFC`), crisp card surfaces (`#FFFFFF`), slate text (`#0F172A` / `#475569` >= 4.5:1 contrast), primary team crimson (`#E11D48`), goalkeeper amber (`#D97706`).
- **Interactive Pitch Nodes**: `<button>` elements with `min-width: 44px; min-height: 44px`, visible `:focus-visible` ring, `aria-label` describing slot + player name + number, zero layout shift on hover/active. On `< sm` viewports, render compact circular token + single-line truncated short name (`max-w-[72px] truncate`) so all 7 nodes fit cleanly without overlapping on `375px` screens; on `sm:+` show fuller badge + position pill + name.
- **Modal**: Focus trap / Escape-to-close, close button `>= 44×44px`, plain-text rendering of all user/AI strings (no `v-html`).
- **Responsive**: Works smoothly on mobile portrait (`375px`) without horizontal page overflow and scales gracefully up to desktop (`1280px+`). Empty squad renders a clean empty state on `/` with a primary CTA link to `/setup`.

---

## 6. Boundaries

- **Always**: Validate all API payloads and external AI outputs with Zod; keep secrets in Nuxt private `runtimeConfig`; normalize `FIREBASE_PRIVATE_KEY` escaped newlines (`\\n` -> `\n`); keep all Firestore collections prefixed with `playbook_`.
- **Ask First**: Enabling Firebase Storage or Turnstile enforcement; adding new dependencies beyond Tailwind v4, `firebase-admin`, `zod`, and `vitest`.
- **Never**: Expose `FIREBASE_PRIVATE_KEY`, `ADMIN_SECRET_KEY`, or AI keys in `public` runtimeConfig or client code; commit `.env` changes; store unvalidated large raw image payloads (`> 48KB` avatar string).
