# Playbook 7v7 Tactical Simulation & Activity Zones Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an interactive, beginner-friendly 7v7 (`2-1-2-1`) tactical simulation engine and positional activity-zone visualizer directly inside `TacticalPitch.vue` so players can inspect operating zones and play/step through all attack, throw-in, corner, defense, counter-attack, and goal-kick scenarios seamlessly in both normal and Fullscreen/Zoom views.

**Architecture:** All tactical geometry, randomized branch builders (accepting injectable `rng`), and zone metadata live as pure TypeScript modules under `shared/tactics/` so they are 100% deterministic to test without DOM or network dependencies. Client playback state lives in `app/composables/useTacticSimulation.ts`, while `SimulationOverlaySvg.vue`, `SimulationToolbar.vue`, and `TacticalPitch.vue` render smooth CSS-transitioned player/opponent/ball tokens, SVG pass/run trajectories, and beginner-friendly Vietnamese step captions entirely inside `[data-pitch-shell]`.

**Tech Stack:** Nuxt `^4.7.1`, Vue `^3.5.46`, TypeScript, Tailwind CSS v4, Vitest + `@vue/test-utils` (`happy-dom`), ESLint, `nuxt typecheck`.

**Spec:** [2026-12-03-tactical-simulation-design.md](file:///d:/code/playbook/docs/superpowers/specs/2026-12-03-tactical-simulation-design.md)

## Global Constraints

- Pitch orientation is horizontal left → right (`GK` at `x=10, y=50`; `ST` at `x=88, y=50`; Left wing at top `y < 50`, Right wing at bottom `y > 50`).
- Role colors remain consistent: `GK` amber (`#d97706`), `LCB`/`RCB` blue (`#2563eb`), `CM`/`LAM`/`RAM` green (`#0f5132`/`#16a34a`), `ST` red (`#dc2626`).
- Empty lineup slots (`null`) must render clean default tactical tokens during simulations; assigned slots must render real player avatar, jersey number, and display name.
- Throw-in and corner off-ball movements follow **Phương án A** (left-side ball shifts `RCB`, `CM`, `RAM` toward the left side; right-side ball shifts `LCB`, `CM`, `LAM` toward the right side).
- All simulation controls, scenario pickers, opponent toggles, and step captions must live inside `[data-pitch-shell]` so they remain accessible in Fullscreen and preserve zero-scroll `100%` fit via `flex-1 min-h-0` + `container-type: size`.
- Animations must respect `prefers-reduced-motion: reduce` (`motion-reduce:transition-none`) and pause timers on tab hidden (`document.hidden`) and unmount.
- Zero extra Firebase reads or API calls; pure client-side simulation.

## Review Focus

1. **Attack build-up direct `GK -> CM -> ST` shortcut rule:** When `GK` randomly passes directly to `CM`, the sequence must skip `LAM`/`RAM` and go straight `CM -> ST -> Goal` rather than adding an extra unwanted pass. (Pinned in Task 2).
2. **Throw-in & corner `Phương án A` directional mirroring:** On left-side set pieces, `RCB`, `CM`, `RAM` must have smaller `y` than their baseline (`y < 50` / closer to left wing); on right-side set pieces, `LCB`, `CM`, `LAM` must mirror cleanly (`y > 50` / closer to right wing) and stay clamped within pitch bounds `[4, 96]`. (Pinned in Task 2).
3. **Opponent token visibility invariant:** Defense scenarios (`defense-open`, `defense-corner`, `defense-throwin`) always keep `forceShowOpponents: true` with 7 opponent markers (`Đ1..Đ7`), even if user turned off `showOpponents` during Attack. (Pinned in Task 2 & Task 3).
4. **Timer & visibility leak prevention in playback composable:** Auto-play timers must clear on pause, scenario switch, unmount, and when `document.hidden` becomes `true`, and never overshoot `steps.length - 1`. (Pinned in Task 3).
5. **Fullscreen zero-scroll invariant with simulation toolbar open:** Even when simulation picker/caption bars are expanded inside `[data-pitch-shell]` during Fullscreen, `[data-pitch-stage]` remains `flex-1 min-h-0` with `overflow-hidden` at `100%` zoom and switches to `overflow-auto` only when `zoom > 100`. (Pinned in Task 4 & Task 5).

---

### Task 1: Shared Tactical Types & Positional Activity Zones

**Files:**
- Create: `shared/types/tactics.ts`
- Create: `shared/tactics/zones.ts`
- Test: `tests/shared/tactics-zones.test.ts`

**Interfaces:**
- Consumes: `FORMATION_SLOTS`, `FormationSlot` (`#shared/constants/formation`)
- Produces in `shared/types/tactics.ts`:
  - `TacticId`, `PitchSide`, `ThrowInZone`, `PitchPoint`, `OpponentToken`, `TacticArrow`, `TacticStep`, `TacticSequence`, `TacticScenarioOption`, `ActivityZoneMeta`
- Produces in `shared/tactics/zones.ts`:
  - `ACTIVITY_ZONES: Record<FormationSlot, ActivityZoneMeta>`
  - `TACTIC_CATALOG: readonly TacticScenarioOption[]`

- [ ] **Step 1: Write failing test in `tests/shared/tactics-zones.test.ts`**

Assert that:
1. `ACTIVITY_ZONES` defines an entry for every slot in `FORMATION_SLOTS` with valid ellipse bounds inside `[0, 100]`, role color matching `GK` amber / `CB` blue / `MF` green / `ST` red, and non-empty Vietnamese `summary` + `tips`.
2. `TACTIC_CATALOG` lists all 9 modes (`activity-zones`, `attack-buildup`, `attack-throwin`, `attack-corner`, `defense-open`, `defense-corner`, `defense-throwin`, `counter-attack`, `goal-kick`).

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/shared/tactics-zones.test.ts`
Expected: FAIL (`Cannot find module '#shared/tactics/zones'`).

- [ ] **Step 3: Implement `shared/types/tactics.ts` and `shared/tactics/zones.ts`**

Define clean types and complete beginner-friendly Vietnamese descriptions for all 7 zones and 9 catalog entries.

- [ ] **Step 4: Run test, lint, and typecheck**

Run: `npx vitest run tests/shared/tactics-zones.test.ts; npm run lint; npm run typecheck`
Expected: PASS, 0 lint errors, exit 0.

- [ ] **Step 5: Commit**

```powershell
git add shared/types/tactics.ts shared/tactics/zones.ts tests/shared/tactics-zones.test.ts
git commit -m "feat(tactics): add tactical simulation types and positional activity zones"
```

---

### Task 2: Pure Tactical Scenario Engine (`shared/tactics/scenarios.ts`)

**Files:**
- Create: `shared/tactics/scenarios.ts`
- Test: `tests/shared/tactics-scenarios.test.ts`

**Interfaces:**
- Consumes: `FORMATION_2121`, `FORMATION_SLOTS`, `FormationSlot` (`#shared/constants/formation`); `PitchPoint`, `PitchSide`, `ThrowInZone`, `TacticId`, `TacticSequence`, `TacticStep` (`#shared/types/tactics`)
- Produces in `shared/tactics/scenarios.ts`:
  - `defaultFormationPoints(): Record<FormationSlot, PitchPoint>`
  - `mirrorPointY(pt: PitchPoint): PitchPoint`
  - `mirrorPlayersForRightSide(players: Record<FormationSlot, PitchPoint>): Record<FormationSlot, PitchPoint>`
  - `generateTacticSequence(options: { id: Exclude<TacticId, 'activity-zones'>; side?: PitchSide; throwInZone?: ThrowInZone }, rng?: () => number): TacticSequence`

- [ ] **Step 1: Write failing tests in `tests/shared/tactics-scenarios.test.ts`**

Cover every scenario & Review Focus requirement using deterministic seeded `rng` stubs:
1. `attack-buildup`:
   - When `rng` selects `CM` first (`GK -> CM`), sequence goes `GK -> CM -> ST -> Goal` (3 passes/shot, skips `LAM`/`RAM`).
   - When `rng` selects `LCB` then `LAM`, sequence goes `GK -> LCB -> LAM -> ST -> Goal`.
2. `attack-throwin`:
   - `own-half` + `left`: `LCB` starts at left touchline, `RCB`, `CM`, `RAM` shift left (`y < baseline`), ends with `ST` scoring (`isGoal: true`).
   - `opp-mid` + `right`: `RAM` takes kick-in on right touchline (`y > 85`), `LCB`, `CM`, `LAM` shift right (`y > baseline`), passes to `LAM | ST` -> `ST` scores.
   - `opp-final` + `left`: `ST` takes deep throw-in -> passes to `LAM | RAM` -> receiver scores (`isGoal: true`).
3. `attack-corner`:
   - `left`: `ST` at left corner `(96, 5)`, `RCB/CM/RAM` shift left, passes to `LAM | RAM` -> scores.
   - `right`: mirrored cleanly to right corner `(96, 95)`, `LCB/CM/LAM` shift right.
4. `defense-open`, `defense-corner`, `defense-throwin`:
   - All set `forceShowOpponents: true`, provide 7 opponents (`Đ1..Đ7`), and position all 7 own players within `[2, 98]` bounds with clear Vietnamese step captions.
5. `counter-attack` and `goal-kick`:
   - Produce valid multi-step sequences with valid coordinates (`[2, 98]`) and non-empty arrows/captions.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/shared/tactics-scenarios.test.ts`
Expected: FAIL (`Cannot find module '#shared/tactics/scenarios'`).

- [ ] **Step 3: Implement `shared/tactics/scenarios.ts`**

Build shared helpers (`pickFrom`, `buildDefaultOpponents`, `mirrorScenarioSide`, `clampPoint`) so Left/Right symmetry is computed cleanly without duplicating step arrays, and every step defines exact `players`, `opponents`, `ball`, `ballHolder`, `arrows`, `title`, and beginner-friendly `description`.

- [ ] **Step 4: Run tests, lint, and typecheck**

Run: `npm test; npm run lint; npm run typecheck`
Expected: PASS, 0 lint errors, exit 0.

- [ ] **Step 5: Commit**

```powershell
git add shared/tactics/scenarios.ts tests/shared/tactics-scenarios.test.ts
git commit -m "feat(tactics): add randomized and mirrored 7v7 tactical scenario generator"
```

---

### Task 3: Client Playback & Simulation State Composable (`useTacticSimulation`)

**Files:**
- Create: `app/composables/useTacticSimulation.ts`
- Test: `tests/app/tactic-simulation.test.ts`

**Interfaces:**
- Consumes: `TacticId`, `PitchSide`, `ThrowInZone`, `TacticSequence`, `TacticStep` (`#shared/types/tactics`); `ACTIVITY_ZONES`, `TACTIC_CATALOG` (`#shared/tactics/zones`); `generateTacticSequence` (`#shared/tactics/scenarios`)
- Produces in `app/composables/useTacticSimulation.ts`:
  - `useTacticSimulation()` returning:
    - Reactive refs/computeds: `activeMode`, `selectedTactic`, `side`, `throwInZone`, `showOpponents`, `effectiveShowOpponents`, `selectedZoneSlot`, `sequence`, `currentStepIndex`, `currentStep`, `isPlaying`, `playbackSpeed`, `menuOpen`
    - Actions: `selectTactic(id)`, `exitSimulation()`, `setSide(side)`, `setThrowInZone(zone)`, `toggleOpponents()`, `selectZoneSlot(slot | null)`, `play()`, `pause()`, `togglePlay()`, `nextStep()`, `prevStep()`, `replayRandom()`, `setSpeed(speed)`, `cleanup()`

- [ ] **Step 1: Write failing tests in `tests/app/tactic-simulation.test.ts`**

Using `vi.useFakeTimers()`:
1. Selecting `'activity-zones'` sets `activeMode === 'zones'` and pauses any playback.
2. Selecting `'attack-buildup'` builds a sequence, sets `activeMode === 'scenario'`, `currentStepIndex === 0`, and auto-advances via `play()` until the final step without overshooting `steps.length - 1`.
3. Selecting `'defense-corner'` forces `effectiveShowOpponents === true` even when `showOpponents` was toggled `false`.
4. `pause()`, `exitSimulation()`, and `cleanup()` stop pending timers cleanly.
5. `replayRandom()` regenerates the scenario sequence and restarts from step `0`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/app/tactic-simulation.test.ts`
Expected: FAIL (`Cannot find module '~/composables/useTacticSimulation'`).

- [ ] **Step 3: Implement `app/composables/useTacticSimulation.ts`**

Include `document.visibilityState === 'hidden'` auto-pause listener and clean `onScopeDispose` / `onUnmounted` cleanup (guarded safely so tests without component lifecycle still work via `cleanup()`).

- [ ] **Step 4: Run tests, lint, and typecheck**

Run: `npm test; npm run lint; npm run typecheck`
Expected: PASS, 0 lint errors, exit 0.

- [ ] **Step 5: Commit**

```powershell
git add app/composables/useTacticSimulation.ts tests/app/tactic-simulation.test.ts
git commit -m "feat(client): add useTacticSimulation playback and mode controller"
```

---

### Task 4: SVG Activity Zones, Pass Arrows, Ball & Opponent Overlays

**Files:**
- Create: `app/components/SimulationOverlaySvg.vue`
- Create: `app/components/SimulationToolbar.vue`
- Test: `tests/components/simulation-ui.test.ts`

**Interfaces:**
- Consumes: `ACTIVITY_ZONES`, `TACTIC_CATALOG` (`#shared/tactics/zones`); `FormationSlot` (`#shared/constants/formation`); `OpponentToken`, `PitchSide`, `TacticArrow`, `TacticId`, `TacticStep`, `ThrowInZone` (`#shared/types/tactics`)
- Produces:
  - `SimulationOverlaySvg.vue` props: `{ mode: 'idle' | 'zones' | 'scenario', selectedZoneSlot: FormationSlot | null, step: TacticStep | null, showOpponents: boolean }` (renders inside the `1000×620` SVG layer: 7 colored zone ellipses, dashed animated pass/run/shot `<path>` arrows with arrowheads, 7 opponent SVG markers `Đ1..Đ7`, and animated soccer ball + goal ring pulse!)
  - `SimulationToolbar.vue` props: `{ activeMode, selectedTactic, side, throwInZone, showOpponents, effectiveShowOpponents, forceOpponents, selectedZoneSlot, currentStep, totalSteps, stepIndex, isPlaying, playbackSpeed, menuOpen }` and emits matching control events (`selectTactic`, `exit`, `setSide`, `setThrowInZone`, `toggleOpponents`, `selectZoneSlot`, `togglePlay`, `prev`, `next`, `replay`, `setSpeed`, `toggleMenu`).

- [ ] **Step 1: Write failing component tests in `tests/components/simulation-ui.test.ts`**

Mount `SimulationOverlaySvg.vue` (inside `<svg>`) and `SimulationToolbar.vue` with `@vue/test-utils` (`happy-dom`):
1. `SimulationOverlaySvg` in `'zones'` mode renders 7 `<ellipse data-zone-slot>` elements and dims non-selected zones when `selectedZoneSlot="CM"`.
2. `SimulationOverlaySvg` in `'scenario'` mode renders pass/run arrows, ball at `step.ball` coordinates, and 7 opponent markers (`Đ1..Đ7`) only when `showOpponents` is true.
3. `SimulationToolbar` renders compact scenario dropdown/pills, Left/Right & Throw-in zone sub-chips when `selectedTactic` is `attack-throwin`, playback buttons (`min-h-11`), beginner narrative caption, and emits all actions accurately.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/components/simulation-ui.test.ts`
Expected: FAIL (`Cannot find module '~/components/SimulationOverlaySvg.vue'`).

- [ ] **Step 3: Implement `SimulationOverlaySvg.vue` and `SimulationToolbar.vue`**

Ensure:
- Inline SVGs only (no emoji UI icons; crisp soccer ball SVG `<circle>` + pentagons).
- All interactive buttons meet `>= 44×44px` (`min-h-11`) with visible `:focus-visible` rings.
- High-contrast caption card (`bg-slate-900/95 text-white` inside pitch shell) so beginners can read every step clearly in both normal and Fullscreen modes.

- [ ] **Step 4: Run tests, lint, and typecheck**

Run: `npm test; npm run lint; npm run typecheck`
Expected: PASS, 0 lint errors, exit 0.

- [ ] **Step 5: Commit**

```powershell
git add app/components/SimulationOverlaySvg.vue app/components/SimulationToolbar.vue tests/components/simulation-ui.test.ts
git commit -m "feat(ui): add simulation SVG overlays and full-screen-ready control bar"
```

---

### Task 5: Integrate Tactical Simulation into `TacticalPitch.vue` & `index.vue` + End-to-End Verification

**Files:**
- Modify: `app/components/TacticalPitch.vue`
- Modify: `app/pages/index.vue`
- Modify: `tests/components/tactical-pitch.test.ts`

**Interfaces:**
- Consumes: `useTacticSimulation` (`~/composables/useTacticSimulation`); `SimulationOverlaySvg.vue`, `SimulationToolbar.vue`; `getSlotBadgeClass`, `getSlotMeta` (`~/utils/playerDisplay`)
- Produces: Seamless simulation trigger button right inside `TacticalPitch.vue` (`showSimulation?: boolean`, default `true` on main pitch, `false` on mini drawer preview), animated player marker positioning with default tactical fallback for unassigned slots, and Fullscreen container layout preservation.

- [ ] **Step 1: Add integration tests to `tests/components/tactical-pitch.test.ts`**

Assert:
1. Clicking **"Mô phỏng"** opens the scenario selector directly inside `[data-pitch-shell]` (available in both normal and Fullscreen mode).
2. Selecting **"Tấn công"** renders step caption, animates player markers to `step.players[slot]`, shows default slot badges (`GK`, `ST`, ...) even when `lineup` is empty, and keeps `overflow-hidden` at `100%` Fullscreen.
3. Selecting **"Phạm vi hoạt động"** renders the 7 zone ellipses inside the pitch SVG and clicking a slot highlights its role explanation.
4. Exiting simulation restores static `2-1-2-1` positions (`FORMATION_2121`) and empty `+` slot behavior.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/components/tactical-pitch.test.ts`
Expected: FAIL because `TacticalPitch.vue` does not wire simulation yet.

- [ ] **Step 3: Update `TacticalPitch.vue` and `app/pages/index.vue`**

Key implementation details:
- Inside `[data-pitch-shell]`:
  - Top controls row: keep Zoom (`-`, `100%`, `+`) + Fullscreen button on top-left, and add **"Mô phỏng chiến thuật"** button on top-right (`min-h-11`, accessible inside Fullscreen too!).
  - Middle `[data-pitch-stage]`: `flex-1 min-h-0` with `container-type: size` in Fullscreen -> shrinks cleanly when `SimulationToolbar` bottom strip is open so Fullscreen NEVER scrolls at `100%` zoom!
  - Player buttons: in `activeMode !== 'idle'`, compute position from `sim.currentStep.value?.players[meta.slot]` (or `FORMATION_2121` in `'zones'`/`'idle'`), show smooth `transition-[left,top] duration-700 ease-out motion-reduce:transition-none`, highlight `ballHolder === meta.slot` with an amber/white pulse ring, and show a default role-colored tactical badge (`getSlotBadgeClass(meta.slot)`) when `player === null`.
  - In `index.vue`: pause simulation automatically if user opens `PlayerDetailModal` or `SquadDrawer`, and pass `:show-simulation="false"` on the mini pitch inside `LineupConfigurator`/`SquadDrawer` if any.

- [ ] **Step 4: Run full automated verification suite + production build**

Run:
```powershell
npx nuxi prepare; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }; npm test; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }; npm run lint; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }; npm run typecheck; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }; Remove-Item -Recurse -Force d:\code\playbook\.output -ErrorAction SilentlyContinue; npm run build
```
Expected: All Vitest tests PASS, `eslint .` 0 errors, `nuxt typecheck` exit 0, `nuxt build` succeeds cleanly.

- [ ] **Step 5: Browser & Fullscreen/Zoom Runtime Verification**

Probe production server `.output/server/index.mjs` (and verify on local browser at `375×812`, `956×440`, `1280×800`) to confirm smooth animation, zero console errors, zero scroll at `100%` Fullscreen with simulation active, and scroll enabled at `> 100%` zoom.

- [ ] **Step 6: Commit**

```powershell
git add app/components/TacticalPitch.vue app/pages/index.vue tests/components/tactical-pitch.test.ts
git commit -m "feat(ui): integrate 7v7 tactical simulation and activity zones into pitch"
```
