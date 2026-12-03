# Playbook 7v7 Women's Tactical Board (V1 Base) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the V1 base of a Vietnamese 7v7 women's football tactics website on Nuxt 4 + Vercel (`2-1-2-1` horizontal static pitch, player detail modal, open player registration + lineup assignment, Firestore persistence with 3-tier Vercel-safe caching, admin-gated edit/delete, and a cached `Gemini → Groq → OpenRouter` AI bio fallback chain).

**Architecture:** Nuxt 4 (`app/` + `server/`) deploys to Vercel Serverless using Firebase Admin SDK inside `server/api/` routes so secrets never reach the browser and all Firestore writes bump a single `playbook_config/meta.version` counter. Reads combine `localStorage` client caching, version-keyed Vercel Edge CDN caching (`GET /api/squad?v=<version>`), and short warm-instance memory caches, while browser-side `<canvas>` compression keeps portraits `<= 35KB` inside individual `playbook_players` docs without requiring Firebase Storage.

**Tech Stack:** Nuxt `^4.7.1`, Vue `^3.5.46`, TypeScript, Tailwind CSS v4 (`@tailwindcss/vite`), `firebase-admin` (`firebase-admin/app`, `firebase-admin/firestore`), `zod`, `vitest`, `@vue/test-utils`, `happy-dom`.

**Spec:** [2026-12-03-playbook-base-design.md](file:///d:/code/playbook/docs/superpowers/specs/2026-12-03-playbook-base-design.md)

## Global Constraints

- Target platform: Vercel Serverless (`https://playbook-navy-tau.vercel.app/`), stateless server runtime, 4.5MB API body ceiling, 10s Hobby function ceiling.
- Fixed formation in V1: `2-1-2-1` horizontal pitch attacking left → right (`GK`, `LCB`, `RCB`, `CM`, `LAM`, `RAM`, `ST`), static markers with `(x, y)` percentage coordinates ready for future animation.
- All Firestore collections must use the `playbook_` prefix (`playbook_players`, `playbook_config`, `playbook_ai_cache`).
- Secrets (`FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `ADMIN_SECRET_KEY`, `GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`) must stay in Nuxt private `runtimeConfig` and never leak into `public` config or client code.
- `ADMIN_SECRET_KEY` gates `PATCH /api/players/[id]` and `DELETE /api/players/[id]`; `POST /api/players` and `PUT /api/lineup` remain open to all team visitors.
- Plain-text rendering (`{{ }}`) for all user and AI strings; zero `v-html`; inline SVG icons only (no emoji UI icons); `>= 44×44px` touch targets; WCAG AA `>= 4.5:1` text contrast.

## Review Focus

1. **Stale/mismatched `?v=` or error response caching on Vercel Edge:** `GET /api/squad?v=999` or any 4xx/5xx error must never receive `s-maxage=86400`; mismatched versions return `Cache-Control: no-store`. (Pinned in Task 4).
2. **Unsafe or oversized portrait URLs / payloads:** `javascript:`, `http://`, `data:image/svg+xml`, and `> 48,000` char strings must fail Zod validation with `422`. (Pinned in Task 1 & Task 4).
3. **Duplicate player across two lineup slots or orphaned starter after deletion:** `PUT /api/lineup` rejects duplicate `playerId` or unknown IDs (`422`), and `DELETE /api/players/[id]` atomically sets matching lineup slots to `null` and increments `meta.version`. (Pinned in Task 3 & Task 4).
4. **Empty `ADMIN_SECRET_KEY` fail-open bypass:** Unset/empty server `ADMIN_SECRET_KEY` must reject with `503` (never match empty strings), and checks must use `crypto.timingSafeEqual`. (Pinned in Task 2).
5. **AI provider 429/timeout/invalid JSON/prompt injection:** `Gemini (3000ms) → Groq (2500ms) → OpenRouter (3000ms)` must skip unconfigured keys, fall back on timeout/429/invalid output, stay `<= 8.5s` worst-case, and return `503` non-blocking error if all providers fail. (Pinned in Task 5).

---

### Task 1: Dependencies, Nuxt Config, Tailwind v4 Tokens & Shared Schemas

**Files:**
- Modify: `package.json`
- Modify: `nuxt.config.ts`
- Create: `vitest.config.ts`
- Create: `app/assets/css/main.css`
- Create: `shared/types/playbook.ts`
- Create: `shared/constants/formation.ts`
- Test: `tests/shared/playbook-schema.test.ts`

**Interfaces:**
- Produces in `shared/constants/formation.ts`:
  - `FORMATION_SLOTS: readonly ['GK', 'LCB', 'RCB', 'CM', 'LAM', 'RAM', 'ST']`
  - `FORMATION_2121: readonly FormationSlotMeta[]`
  - `PREFERRED_POSITION_OPTIONS`, `DOMINANT_FOOT_OPTIONS`, `STRENGTH_OPTIONS`
- Produces in `shared/types/playbook.ts`:
  - Types: `FormationSlot`, `PreferredPosition`, `DominantFoot`, `Player`, `LineupSlots`, `SquadMeta`, `SquadSnapshot`, `CreatePlayerInput`, `UpdatePlayerInput`, `AiBioRequest`, `AiBioResponse`
  - Schemas: `AvatarSchema`, `CreatePlayerSchema`, `UpdatePlayerSchema`, `LineupUpdateSchema`, `AiBioRequestSchema`, `AiBioResponseSchema`, `AdminVerifySchema`, `createEmptyLineup()`

- [ ] **Step 1: Install runtime and dev dependencies**

Run:
```powershell
npm install firebase-admin zod tailwindcss @tailwindcss/vite; npm install -D vitest @vue/test-utils happy-dom
```
Expected: `package.json` updated with dependencies and `package-lock.json` updated without peer conflicts.

- [ ] **Step 2: Configure `package.json` test script and `vitest.config.ts`**

Add `"test": "vitest run"` and `"typecheck": "nuxt typecheck"` to `package.json` scripts. Create `vitest.config.ts` mapping `#shared` → `./shared`, `~` → `./app`, `@` → `./app`, and `#server` → `./server`.

- [ ] **Step 3: Write the failing test in `tests/shared/playbook-schema.test.ts`**

```typescript
import { describe, expect, it } from 'vitest'
import {
  CreatePlayerSchema,
  LineupUpdateSchema,
  createEmptyLineup,
} from '#shared/types/playbook'
import { FORMATION_2121, FORMATION_SLOTS } from '#shared/constants/formation'

describe('playbook shared schemas and formation constants', () => {
  it('defines all 7 fixed 2-1-2-1 slots with valid left-to-right coordinates', () => {
    expect(FORMATION_SLOTS).toEqual(['GK', 'LCB', 'RCB', 'CM', 'LAM', 'RAM', 'ST'])
    expect(FORMATION_2121).toHaveLength(7)
    const gk = FORMATION_2121.find((s) => s.slot === 'GK')!
    const st = FORMATION_2121.find((s) => s.slot === 'ST')!
    expect(gk.x).toBeLessThan(st.x)
  })

  it('rejects unsafe or oversized avatars', () => {
    const base = {
      name: 'Lan Anh',
      number: 10,
      preferredPosition: 'CM',
      dominantFoot: 'right',
      strengths: ['Giữ nhịp'],
      bio: 'Chuyền thoáng',
    }
    expect(CreatePlayerSchema.safeParse({ ...base, avatar: 'javascript:alert(1)' }).success).toBe(false)
    expect(CreatePlayerSchema.safeParse({ ...base, avatar: 'http://example.com/a.jpg' }).success).toBe(false)
    expect(CreatePlayerSchema.safeParse({ ...base, avatar: 'data:image/svg+xml;base64,PHN2Zz4=' }).success).toBe(false)
    expect(CreatePlayerSchema.safeParse({ ...base, avatar: 'data:image/webp;base64,' + 'a'.repeat(48001) }).success).toBe(false)
    expect(CreatePlayerSchema.safeParse({ ...base, avatar: 'data:image/webp;base64,UklGRg==' }).success).toBe(true)
    expect(CreatePlayerSchema.safeParse({ ...base, avatar: 'https://cdn.example.com/a.webp' }).success).toBe(true)
  })

  it('rejects duplicate player assignments across lineup slots', () => {
    const dup = { ...createEmptyLineup(), GK: 'p1', ST: 'p1' }
    expect(LineupUpdateSchema.safeParse({ slots: dup }).success).toBe(false)
    const valid = { ...createEmptyLineup(), GK: 'p1', ST: 'p2' }
    expect(LineupUpdateSchema.safeParse({ slots: valid }).success).toBe(true)
  })
})
```

- [ ] **Step 4: Run test to verify it fails**

Run: `npx vitest run tests/shared/playbook-schema.test.ts`
Expected: FAIL because `#shared/types/playbook` and `#shared/constants/formation` do not exist yet.

- [ ] **Step 5: Implement `shared/constants/formation.ts` and `shared/types/playbook.ts`**

Create `shared/constants/formation.ts` with exact `2-1-2-1` coordinates (`GK (10,50)`, `LCB (29,28)`, `RCB (29,72)`, `CM (50,50)`, `LAM (71,27)`, `RAM (71,73)`, `ST (88,50)`), Vietnamese labels/short hints, and curated options (`PREFERRED_POSITION_OPTIONS`, `DOMINANT_FOOT_OPTIONS`, `STRENGTH_OPTIONS`).
Create `shared/types/playbook.ts` with strict Zod validation (`AvatarSchema` allowing empty `""`, `https://` URL `<= 500` chars, or `^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$` `<= 48000` chars; `LineupUpdateSchema` checking 7 keys and `Set` uniqueness on non-null IDs).

- [ ] **Step 6: Configure `nuxt.config.ts` and `app/assets/css/main.css`**

In `nuxt.config.ts`:
- Wire `@tailwindcss/vite` in `vite.plugins`, add `css: ['~/assets/css/main.css']`.
- Declare `runtimeConfig` private keys (`firebaseProjectId`, `firebaseClientEmail`, `firebasePrivateKey`, `adminSecretKey`, `geminiApiKey`, `geminiModel`, `groqApiKey`, `openrouterApiKey`) and `public` (`siteUrl`, `gtagId`) populated cleanly from `process.env`.
- Add `app.head` Google Fonts link (`Be Vietnam Pro` + `Barlow Condensed`) and `<html lang="vi">`.
In `app/assets/css/main.css`:
- `@import "tailwindcss";` and `@theme` semantic tokens (`--color-turf-dark: #0f5132`, `--color-turf-light: #15803d`, `--color-team-crimson: #e11d48`, `--color-gk-amber: #d97706`, `--color-surface: #ffffff`, `--color-canvas: #f8fafc`, `--color-ink: #0f172a`, `--font-sans`, `--font-display`).

- [ ] **Step 7: Run tests and verify they pass**

Run: `npx vitest run tests/shared/playbook-schema.test.ts`
Expected: PASS (3/3 tests).

- [ ] **Step 8: Commit**

```powershell
git add package.json package-lock.json nuxt.config.ts vitest.config.ts app/assets/css/main.css shared/ tests/shared/
git commit -m "chore: setup tailwind v4, runtime config, and shared playbook schemas"
```

---

### Task 2: Firebase Admin Setup, Warm Cache Utility & Fail-Closed Admin Auth

**Files:**
- Create: `server/utils/firebaseAdmin.ts`
- Create: `server/utils/warmCache.ts`
- Create: `server/utils/adminAuth.ts`
- Create: `server/utils/httpError.ts`
- Test: `tests/server/admin-auth.test.ts`
- Test: `tests/server/warm-cache.test.ts`

**Interfaces:**
- Consumes: `useRuntimeConfig()` (in route layer)
- Produces:
  - `server/utils/firebaseAdmin.ts`: `normalizePrivateKey(raw: string): string`, `getFirestoreDb(config?: FirebaseServerConfig): Firestore`
  - `server/utils/warmCache.ts`: `createWarmCache<T>(ttlMs: number): WarmCache<T>` with `get()`, `set(val)`, `invalidate()`
  - `server/utils/adminAuth.ts`: `verifyAdminSecret(provided: string | undefined, expected: string | undefined): { valid: boolean; reason: 'ok' | 'unconfigured' | 'unauthorized' }`, `assertAdminHeader(headerVal: string | undefined, expected: string | undefined): void`
  - `server/utils/httpError.ts`: `throwApiError(statusCode: number, code: string, message: string, details?: unknown): never`

- [ ] **Step 1: Write failing tests in `tests/server/admin-auth.test.ts` and `tests/server/warm-cache.test.ts`**

```typescript
// tests/server/admin-auth.test.ts
import { describe, expect, it } from 'vitest'
import { verifyAdminSecret } from '#server/utils/adminAuth'

describe('verifyAdminSecret', () => {
  it('fails closed as unconfigured when server secret is empty or whitespace', () => {
    expect(verifyAdminSecret('', '')).toEqual({ valid: false, reason: 'unconfigured' })
    expect(verifyAdminSecret('abc', '   ')).toEqual({ valid: false, reason: 'unconfigured' })
  })

  it('rejects mismatched or missing provided keys', () => {
    expect(verifyAdminSecret(undefined, 'secret-123')).toEqual({ valid: false, reason: 'unauthorized' })
    expect(verifyAdminSecret('wrong', 'secret-123')).toEqual({ valid: false, reason: 'unauthorized' })
    expect(verifyAdminSecret('secret-124', 'secret-123')).toEqual({ valid: false, reason: 'unauthorized' })
  })

  it('accepts exact matching secret', () => {
    expect(verifyAdminSecret('secret-123', 'secret-123')).toEqual({ valid: true, reason: 'ok' })
  })
})
```
And in `tests/server/warm-cache.test.ts`: test `set` → `get` returns cached value before TTL, returns `null` after fake-timer advance past `ttlMs`, and `invalidate()` clears immediately.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/server/admin-auth.test.ts tests/server/warm-cache.test.ts`
Expected: FAIL with missing module errors.

- [ ] **Step 3: Implement `httpError.ts`, `adminAuth.ts`, `warmCache.ts`, and `firebaseAdmin.ts`**

- `adminAuth.ts` uses `crypto.timingSafeEqual` on equal-length SHA-256 digests (`crypto.createHash('sha256')`) so different-length inputs never leak length or throw `RangeError`.
- `firebaseAdmin.ts` uses modular `initializeApp`, `getApps`, `getApp`, `cert` from `firebase-admin/app` and `getFirestore` from `firebase-admin/firestore`, normalizing `\\n` → `\n` on `privateKey`, and throwing `503` via `throwApiError` if Firebase credentials are missing.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/server/admin-auth.test.ts tests/server/warm-cache.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add server/utils/ tests/server/
git commit -m "feat(server): add fail-closed admin auth, warm cache, and firebase admin helpers"
```

---

### Task 3: Firestore Squad Repository (`playbook_*` Namespace & Atomic Versioning)

**Files:**
- Create: `server/utils/squadRepo.ts`
- Test: `tests/server/squad-repo.test.ts`

**Interfaces:**
- Consumes: `CreatePlayerInput`, `UpdatePlayerInput`, `LineupSlots`, `Player`, `SquadMeta`, `SquadSnapshot`, `createEmptyLineup` (`#shared/types/playbook`); `createWarmCache` (`#server/utils/warmCache`); `throwApiError` (`#server/utils/httpError`)
- Produces:
  - `SquadStore` interface (`readMeta`, `ensureMetaAndLineup`, `listPlayers`, `readLineup`, `runTransaction<T>(fn)`)
  - `createFirestoreSquadStore(db: Firestore): SquadStore`
  - `createSquadRepo(store: SquadStore): SquadRepo` with:
    - `getMeta(): Promise<SquadMeta>`
    - `getSquad(): Promise<SquadSnapshot>`
    - `createPlayer(input: CreatePlayerInput): Promise<{ player: Player; squad: SquadSnapshot }>`
    - `updatePlayer(id: string, patch: UpdatePlayerInput): Promise<{ player: Player; squad: SquadSnapshot }>`
    - `deletePlayer(id: string): Promise<SquadSnapshot>`
    - `updateLineup(slots: LineupSlots): Promise<SquadSnapshot>`

- [ ] **Step 1: Write failing tests in `tests/server/squad-repo.test.ts`**

Create an in-memory fake `SquadStore` implementing the exact transactional contract and assert:
1. `getMeta()` initializes `{ version: 1 }` once when empty and hits warm cache on repeat calls (`readMetaCount === 1`).
2. `createPlayer()` stores sorted players (by `number` asc, then Vietnamese `name`), increments `meta.version`, and refreshes `getSquad()` warm cache.
3. `updateLineup()` rejects (`422`) when any non-null slot references a non-existent `playerId`; succeeds and increments `version` when all exist.
4. `deletePlayer()` atomically removes the player, sets any lineup slot holding that `playerId` to `null`, increments `version`, and throws `404` for unknown ID.
5. `updatePlayer()` updates fields, preserves `createdAt`, updates `updatedAt`, increments `version`, and throws `404` for unknown ID.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/server/squad-repo.test.ts`
Expected: FAIL (`squadRepo` not found).

- [ ] **Step 3: Implement `server/utils/squadRepo.ts`**

Keep Firestore collection names explicitly pinned (`PLAYBOOK_PLAYERS = 'playbook_players'`, `PLAYBOOK_CONFIG = 'playbook_config'`, doc IDs `'meta'` and `'lineup'`). Wrap mutations inside `db.runTransaction(...)` so `meta.version` increments atomically with every write and refreshes both `metaCache` (3s TTL) and `squadCache` (15s TTL) on completion.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/server/squad-repo.test.ts`
Expected: PASS (5/5 tests).

- [ ] **Step 5: Commit**

```powershell
git add server/utils/squadRepo.ts tests/server/squad-repo.test.ts
git commit -m "feat(server): add namespaced firestore squad repository with atomic versioning"
```

---

### Task 4: Squad, Lineup & Admin HTTP Routes with Versioned Vercel Edge Caching

**Files:**
- Create: `server/utils/squadHandlers.ts`
- Create: `server/api/meta.get.ts`
- Create: `server/api/squad.get.ts`
- Create: `server/api/players/index.post.ts`
- Create: `server/api/players/[id].patch.ts`
- Create: `server/api/players/[id].delete.ts`
- Create: `server/api/lineup.put.ts`
- Create: `server/api/admin/verify.post.ts`
- Test: `tests/server/squad-handlers.test.ts`

**Interfaces:**
- Consumes: `SquadRepo` (`#server/utils/squadRepo`); `assertAdminHeader`, `verifyAdminSecret` (`#server/utils/adminAuth`); schemas (`#shared/types/playbook`)
- Produces: Testable handler functions in `server/utils/squadHandlers.ts` (`handleGetMeta`, `handleGetSquad`, `handleCreatePlayer`, `handleUpdatePlayer`, `handleDeletePlayer`, `handleUpdateLineup`, `handleVerifyAdmin`) returning `{ status, headers, body }`, plus thin Nitro `defineEventHandler` wrappers under `server/api/`.

- [ ] **Step 1: Write failing tests in `tests/server/squad-handlers.test.ts`**

Assert:
1. `handleGetMeta` sets `Cache-Control: public, max-age=0, s-maxage=5, stale-while-revalidate=15`.
2. `handleGetSquad` with `?v=<currentVersion>` sets `Cache-Control: public, max-age=60, s-maxage=86400, stale-while-revalidate=3600` and `ETag: "v<version>"`.
3. `handleGetSquad` with stale/mismatched `?v=999` sets `Cache-Control: no-store` (never CDN-cached!).
4. `handleGetSquad` without `?v` sets `Cache-Control: public, max-age=0, s-maxage=5, stale-while-revalidate=15`.
5. `handleCreatePlayer` returns `201` on valid input and throws `422` on invalid jersey (`0` or `100`) or invalid avatar.
6. `handleUpdatePlayer` and `handleDeletePlayer` reject missing/invalid `x-admin-key` (`401`/`503`) before mutating repo, and pass when key matches.
7. `handleUpdateLineup` rejects duplicate slot assignment with `422`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/server/squad-handlers.test.ts`
Expected: FAIL (`squadHandlers` not found).

- [ ] **Step 3: Implement `server/utils/squadHandlers.ts` and all 7 `server/api/` files**

Each Nitro route reads `useRuntimeConfig(event)`, gets the shared `SquadRepo` singleton (`getSharedSquadRepo(config)`), delegates to `squadHandlers.ts`, applies response headers (`setResponseHeaders`, `setResponseStatus`), and returns JSON. Never cache error responses.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/server/squad-handlers.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add server/utils/squadHandlers.ts server/api/ tests/server/squad-handlers.test.ts
git commit -m "feat(api): add squad, lineup, admin routes with versioned vercel edge headers"
```

---

### Task 5: Ranked AI Fallback Chain (`Gemini → Groq → OpenRouter`) & AI Cache

**Files:**
- Create: `server/utils/aiFallback.ts`
- Create: `server/api/ai/player-bio.post.ts`
- Test: `tests/server/ai-fallback.test.ts`

**Interfaces:**
- Consumes: `AiBioRequest`, `AiBioRequestSchema`, `AiBioResponse`, `AiBioResponseSchema` (`#shared/types/playbook`); `throwApiError` (`#server/utils/httpError`); `getFirestoreDb` (`#server/utils/firebaseAdmin`)
- Produces:
  - `AiCacheStore` (`get(key)`, `set(key, entry)`), `AiProviderConfig` (`geminiApiKey`, `geminiModel`, `groqApiKey`, `openrouterApiKey`), `AiFallbackDeps` (`cache`, `config`, `fetchFn`)
  - `buildAiCacheKey(input: AiBioRequest): string`
  - `sanitizePromptInput(text: string): string`
  - `generatePlayerBio(input: AiBioRequest, deps: AiFallbackDeps): Promise<AiBioResponse>`
  - `POST /api/ai/player-bio`

- [ ] **Step 1: Write failing tests in `tests/server/ai-fallback.test.ts`**

Using injected `fetchFn` and fake `AiCacheStore`, assert:
1. Cache hit returns `{ bio, provider, cached: true }` with zero HTTP calls.
2. When Gemini returns `429` (overload), falls back to Groq (`llama-3.1-8b-instant`) and caches result with `provider: 'groq'`.
3. When Gemini times out (`AbortError`) and Groq returns `500`, falls back to OpenRouter (`google/gemini-2.0-flash-001`) and returns `{ provider: 'openrouter', cached: false }`.
4. When a provider returns unsafe/malformed/too-short text (e.g. `""` or `< 10 chars`) or skips because API key is empty, advances to next provider cleanly.
5. When all 3 providers fail or are unconfigured, throws `503` `AI_UNAVAILABLE` without crashing server.
6. Timeout options stay within Vercel Hobby budget (`gemini: 3000ms`, `groq: 2500ms`, `openrouter: 3000ms`).

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/server/ai-fallback.test.ts`
Expected: FAIL (`aiFallback` not found).

- [ ] **Step 3: Implement `server/utils/aiFallback.ts` and `server/api/ai/player-bio.post.ts`**

- Strip control chars/newlines from user fields (`sanitizePromptInput`) to mitigate prompt injection.
- Prompt instructs the model to write 1–2 encouraging, practical Vietnamese sentences (`<= 260 chars`) describing the player's role on a women's 7v7 team in plain text.
- Strip wrapping quotes/markdown from model text and validate with `z.string().trim().min(10).max(350)`.
- Cache successful outputs in `playbook_ai_cache/{hash}` with 7-day `expiresAt`, plus a lightweight warm-instance throttle (`<= 20` requests per minute) to protect API quota.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/server/ai-fallback.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add server/utils/aiFallback.ts server/api/ai/player-bio.post.ts tests/server/ai-fallback.test.ts
git commit -m "feat(ai): add cached Gemini -> Groq -> OpenRouter bio fallback chain"
```

---

### Task 6: Client Image Compression, Display Formatters & Version-Aware Squad Store

**Files:**
- Create: `app/utils/imageCompress.ts`
- Create: `app/utils/playerDisplay.ts`
- Create: `app/composables/useSquadStore.ts`
- Test: `tests/app/player-display.test.ts`
- Test: `tests/app/squad-store.test.ts`

**Interfaces:**
- Consumes: `Player`, `LineupSlots`, `SquadSnapshot`, `SquadMeta`, `CreatePlayerInput`, `UpdatePlayerInput`, `AiBioRequest`, `AiBioResponse` (`#shared/types/playbook`); `FORMATION_2121`, `FORMATION_SLOTS` (`#shared/constants/formation`)
- Produces:
  - `app/utils/imageCompress.ts`: `compressPortraitFile(file: File, maxDataUrlLength?: number): Promise<string>`
  - `app/utils/playerDisplay.ts`: `getPlayerInitials(name: string): string`, `getPlayerDisplayName(player: Pick<Player, 'name' | 'nickname'>): string`, `findAssignedSlot(lineup: LineupSlots, playerId: string): FormationSlot | null`, `countAssignedSlots(lineup: LineupSlots): number`, `pickNewerSnapshot(a: SquadSnapshot | null, b: SquadSnapshot | null): SquadSnapshot | null`
  - `app/composables/useSquadStore.ts`: `useSquadStore()` exposing `{ squad, loading, syncing, error, adminUnlocked, initSquad, syncWithMeta, addPlayer, saveLineup, unlockAdmin, lockAdmin, updatePlayer, deletePlayer, suggestPlayerBio }`

- [ ] **Step 1: Write failing tests in `tests/app/player-display.test.ts` and `tests/app/squad-store.test.ts`**

Test:
1. `getPlayerInitials('Nguyễn Lan Anh')` → `'LA'`, single word `'Vy'` → `'VY'`, empty/spaces handled safely.
2. `getPlayerDisplayName` prefers trimmed `nickname` if non-empty, else last 2 words or full `name`.
3. `pickNewerSnapshot` strictly prefers higher `version` (prevents stale SSR payload from overwriting fresher `localStorage` state immediately after a mutation).
4. `syncWithMeta` logic: if `meta.version === current.version`, makes **0** calls to `/api/squad`; if `meta.version > current.version`, fetches `/api/squad?v=${meta.version}` and updates `localStorage`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/app/player-display.test.ts tests/app/squad-store.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `imageCompress.ts`, `playerDisplay.ts`, and `useSquadStore.ts`**

- `compressPortraitFile`: validates `file.type.startsWith('image/')`, crops centered square on an offscreen `<canvas>` at `200×200`, tries `image/webp` quality `[0.8, 0.65, 0.5, 0.35]` then `image/jpeg` `[0.7, 0.5, 0.35]` until `dataUrl.length <= 35_000`.
- `useSquadStore`: stores cached snapshot in `localStorage` (`playbook_squad_cache_v1`), stores verified admin key in `sessionStorage` (`playbook_admin_key`) only.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/app/player-display.test.ts tests/app/squad-store.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add app/utils/ app/composables/ tests/app/
git commit -m "feat(client): add browser avatar compression, formatters, and versioned squad cache"
```

---

### Task 7: Main Tactical Pitch (`/`), Header & Accessible Player Detail Modal

**Files:**
- Modify: `app/app.vue`
- Create: `app/components/AppHeader.vue`
- Create: `app/components/TacticalPitch.vue`
- Create: `app/components/PlayerDetailModal.vue`
- Create: `app/pages/index.vue`
- Test: `tests/components/tactical-pitch.test.ts`

**Interfaces:**
- Consumes: `useSquadStore` (`~/composables/useSquadStore`), `getPlayerInitials`, `getPlayerDisplayName`, `countAssignedSlots` (`~/utils/playerDisplay`), `FORMATION_2121`, `FORMATION_SLOTS` (`#shared/constants/formation`), `Player`, `FormationSlot`, `LineupSlots` (`#shared/types/playbook`)
- Produces:
  - `TacticalPitch.vue` props: `{ lineup: LineupSlots, players: Player[], interactiveEmpty?: boolean }`, emits: `{ selectPlayer: [player: Player, slot: FormationSlot], selectEmptySlot: [slot: FormationSlot] }`
  - `PlayerDetailModal.vue` props: `{ open: boolean, player: Player | null, assignedSlot: FormationSlot | null }`, emits: `{ close: [] }`

- [ ] **Step 1: Write failing component tests in `tests/components/tactical-pitch.test.ts`**

Mount `TacticalPitch.vue` and `PlayerDetailModal.vue` with `@vue/test-utils` (`happy-dom`):
1. Renders all 7 slot buttons (`GK, LCB, RCB, CM, LAM, RAM, ST`) positioned via `%` coordinates from `FORMATION_2121`.
2. Occupied slot displays player jersey number, accessible `aria-label`, and clicking emits `selectPlayer` with the right `(player, slot)`.
3. Empty slot renders accessible assign button and emits `selectEmptySlot(slot)`.
4. `PlayerDetailModal.vue` renders player bio as plain text (script-like text `<img src=x onerror=alert(1)>` is escaped, never raw HTML), exposes `role="dialog"` + `aria-modal="true"`, and emits `close` on Escape key or close button click.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/components/tactical-pitch.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `AppHeader.vue`, `TacticalPitch.vue`, `PlayerDetailModal.vue`, `app/app.vue`, and `app/pages/index.vue`**

Key UI/UX details:
- `TacticalPitch.vue`: Responsive `aspect-[1000/620]` stadium SVG pitch (alternating `#0F5132` / `#15803D` grass stripes, crisp white pitch lines, left/right goals, subtle left-to-right attack arrow). Each marker is a `<button>` with `min-w-11 min-h-11` (`>= 44×44px`), visible `focus-visible:ring-2 focus-visible:ring-white`, amber badge for `GK` (`bg-gk-amber`) and crimson for outfield (`bg-team-crimson`), compact `<sm` name pill (`max-w-[72px] truncate`) so `375px` mobile screens never overlap.
- `index.vue`: Uses `useAsyncData` / `initSquad()`, renders pitch + starting summary (`X/7` starters + total squad count) + empty state banner linking to `/setup` when `players.length === 0` + `PlayerDetailModal`, and navigates `selectEmptySlot(slot)` to `/setup?slot=${slot}`. Uses inline SVGs only (`width` & `height` specified).

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/components/tactical-pitch.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add app/app.vue app/components/AppHeader.vue app/components/TacticalPitch.vue app/components/PlayerDetailModal.vue app/pages/index.vue tests/components/tactical-pitch.test.ts
git commit -m "feat(ui): build horizontal 2-1-2-1 tactical pitch and player detail modal"
```

---

### Task 8: Configuration Screen (`/setup`), Lineup Assigner, Player Form + Admin Mode & Final Verification

**Files:**
- Create: `app/components/LineupConfigurator.vue`
- Create: `app/components/PlayerFormModal.vue`
- Create: `app/components/SquadRosterList.vue`
- Create: `app/pages/setup.vue`
- Test: `tests/components/lineup-configurator.test.ts`

**Interfaces:**
- Consumes: `useSquadStore`, `compressPortraitFile`, `getPlayerInitials`, `findAssignedSlot`, `FORMATION_2121`, `PREFERRED_POSITION_OPTIONS`, `DOMINANT_FOOT_OPTIONS`, `STRENGTH_OPTIONS`
- Produces:
  - `LineupConfigurator.vue` props: `{ lineup: LineupSlots, players: Player[], saving: boolean }`, emits: `{ save: [slots: LineupSlots] }`
  - `PlayerFormModal.vue` props: `{ open: boolean, initialPlayer?: Player | null, saving: boolean, aiLoading: boolean }`, emits: `{ close: [], submit: [payload: CreatePlayerInput], suggestAi: [draft: AiBioRequest, callback: (bio: string) => void] }`
  - `SquadRosterList.vue` props: `{ players: Player[], lineup: LineupSlots, adminUnlocked: boolean }`, emits: `{ view: [player: Player], edit: [player: Player], delete: [player: Player] }`

- [ ] **Step 1: Write failing tests in `tests/components/lineup-configurator.test.ts`**

Test `LineupConfigurator.vue`:
1. Assigning a player who already occupies another slot automatically moves them from the old slot to the new slot (preventing duplicate slot state on the client before `PUT /api/lineup`).
2. Clicking **"Lưu đội hình"** emits the updated `LineupSlots` object.
3. Clearing a slot sets that slot to `null` and updates `X/7` counter.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/components/lineup-configurator.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `LineupConfigurator.vue`, `PlayerFormModal.vue`, `SquadRosterList.vue`, and `app/pages/setup.vue`**

Key UI/UX details:
- `setup.vue`: Mobile tabs (`Xếp đội hình` / `Danh sách cầu thủ`) and desktop 2-column grid, reading optional `?slot=` query param to highlight that target slot in `LineupConfigurator.vue`, plus a compact **Admin Mode** bar (`ADMIN_SECRET_KEY` input calling `unlockAdmin`, clear lock button, explicit confirmation modal/prompt before `deletePlayer`).
- `PlayerFormModal.vue`: Visible labels on all inputs, inline field errors below inputs, photo upload input triggering `compressPortraitFile` + optional `https://` URL switch + live circular preview, strength multi-select chips (up to 4), and **"Gợi ý bằng AI"** button with spinner & graceful inline error notice if AI is unavailable (submit stays enabled).

- [ ] **Step 4: Run full automated verification suite**

Run:
```powershell
npx vitest run
npx nuxt typecheck
npm run build
```
Expected: All Vitest tests PASS, `nuxt typecheck` exits `0`, and `npm run build` produces clean `.output` for Vercel without errors or warnings about missing exports.

- [ ] **Step 5: Browser & Responsive Runtime Check (Local Server)**

Start local server (`npm run dev`), inspect `/` and `/setup` at `375×812` (mobile) and `1280×800` (desktop) via Browser subagent / DevTools: verify zero console errors, zero horizontal page overflow, all 7 pitch nodes legible and clickable (`>= 44×44px`), modal opens/closes via click & Escape, and (with `.env` Firestore connected) verify `GET /api/meta` and `GET /api/squad` cache headers.

- [ ] **Step 6: Commit**

```powershell
git add app/components/LineupConfigurator.vue app/components/PlayerFormModal.vue app/components/SquadRosterList.vue app/pages/setup.vue tests/components/lineup-configurator.test.ts
git commit -m "feat(setup): add 2-1-2-1 lineup configurator, player form, and admin controls"
```
