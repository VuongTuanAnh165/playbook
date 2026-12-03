# Design Spec: Playbook 7v7 Tactical Simulation & Activity Zones — V2

Status: approved-by-user (ready for implementation plan)
Date: 2026-12-03
Base Spec: [2026-12-03-playbook-base-design.md](file:///d:/code/playbook/docs/superpowers/specs/2026-12-03-playbook-base-design.md), [2026-12-03-single-screen-pitch-controls.md](file:///d:/code/playbook/docs/superpowers/specs/2026-12-03-single-screen-pitch-controls.md)

---

## 1. Objective

Add an interactive, beginner-friendly 7v7 (`2-1-2-1`) tactical simulation and positional activity-zone visualizer directly inside the main pitch shell (`TacticalPitch.vue`) so users — especially players unfamiliar with football jargon — can understand where each position operates and how the team moves with and without the ball, in both normal and Fullscreen/Zoom views.

### Core Principles
- **Real Roster + Default Fallback**: Any slot filled in `lineup` uses that player's real avatar, jersey number, and display name during simulations; any empty (`null`) slot renders a crisp default tactical token (`GK`, `LCB`, `RCB`, `CM`, `LAM`, `RAM`, `ST`) so simulations always run even on an empty lineup.
- **Fullscreen & Zoom Compatible**: All scenario selection, sub-options, opponent toggle, playback controls, and narrative captions live inside `[data-pitch-shell]` so they remain fully accessible in Fullscreen (`fixed inset-0 z-40`) and scale identically when zoomed (`100%–200%`).
- **60fps Smooth & Reduced-Motion Safe**: Player/opponent/ball coordinates live in percentage `(x, y)` on `1000×620`, transitioning smoothly with GPU-friendly easing and honoring `prefers-reduced-motion` (`motion-reduce:transition-none`). Pure client-side engine — zero extra Firebase reads or API calls.

---

## 2. Tactical Modes & Scenarios

### Mode 0: Activity Zones (`activity-zones`)
- Renders 7 translucent elliptical/rounded operating zones on the turf using the canonical role colors:
  - `GK`: Amber (`#d97706`) — Goal & penalty area (`cx=11, cy=50, rx=10, ry=28`)
  - `LCB`: Blue (`#2563eb`) — Left defensive half & cover (`cx=34, cy=31, rx=18, ry=20`)
  - `RCB`: Blue (`#2563eb`) — Right defensive half & cover (`cx=34, cy=69, rx=18, ry=20`)
  - `CM`: Green (`#16a34a`) — Central engine connecting lines (`cx=50, cy=50, rx=20, ry=24`)
  - `LAM`: Green (`#16a34a`) — Left attacking half-space & wing (`cx=66, cy=28, rx=20, ry=20`)
  - `RAM`: Green (`#16a34a`) — Right attacking half-space & wing (`cx=66, cy=72, rx=20, ry=20`)
  - `ST`: Red (`#dc2626`) — Final third & opponent box (`cx=80, cy=50, rx=16, ry=26`)
- Default shows all 7 zones softly; clicking a slot on the pitch or a position pill highlights that single zone (`opacity-100` vs dimmed others) and displays plain-Vietnamese guidance ("Phạm vi di chuyển & khi nào dâng/lùi").

### Mode 1: Attack Build-Up (`attack-buildup`)
Randomized branch generator (pure function accepting `rng?: () => number` for deterministic testing):
- **Branch A (`GK -> CM`)**:
  1. `GK` passes directly to `CM` (since central lane is open).
  2. `CM` threads a pass forward to `ST` as `LAM`/`RAM` push wide to stretch defenders.
  3. `ST` shoots and scores into the right goal (`goal: true`).
- **Branch B (`GK -> LCB | RCB`)**:
  1. `GK` passes out to `LCB` or `RCB`.
  2. Chosen center-back advances and passes randomly to `CM`, `LAM`, or `RAM`.
  3. Receiver combines and feeds `ST` in front of goal.
  4. `ST` shoots and scores (`goal: true`).

### Mode 2: Attack Throw-In / Kick-In (`attack-throwin`)
Sub-controls: **Zone** (`own-half` | `opp-mid` | `opp-final`) and **Side** (`left` | `right`).
Off-ball shifting uses **Phương án A** (compact wing-shift toward the ball side with rear safety cover):
- When `side === 'left'`: `RCB`, `CM`, `RAM` shift upward (`y` decreases toward left wing) to tighten passing lanes and cover the middle.
- When `side === 'right'`: `LCB`, `CM`, `LAM` shift downward (`y` increases toward right wing).
Ball chains:
1. **`own-half`**: `LCB` (left) or `RCB` (right) takes kick-in → random to `CM | LAM | RAM | ST` → if not `ST`, passes to `ST` → `ST` scores.
2. **`opp-mid`**: `LAM` (left) or `RAM` (right) takes kick-in → random to opposite AM (`RAM`/`LAM`) or `ST` → if not `ST`, passes to `ST` → `ST` scores.
3. **`opp-final`**: `ST` takes kick-in from deep left or right wing → random to `LAM | RAM` arriving in the box → receiver scores.

### Mode 3: Attack Corner Kick (`attack-corner`)
Sub-control: **Side** (`left` | `right`).
- `ST` moves to the attacking corner (`(96, 5)` for left, `(96, 95)` for right).
- **Phương án A shifting**: Left corner shifts `RCB`, `CM`, `RAM` toward the left side (with `RCB` guarding central counter lane); Right corner shifts `LCB`, `CM`, `LAM` toward the right side.
- `ST` delivers corner randomly to `LAM` or `RAM` attacking the penalty spot → finishes into goal (`goal: true`).

### Mode 4: Open-Play Defense (`defense-open`)
- Always displays 7 opponent markers (`Đ1..Đ7`, dark indigo/slate jersey tokens smaller/distinct from our team) attacking right → left (`Đ1` GK → `Đ2/Đ3` → `Đ4` → `Đ5/Đ6` → `Đ7`).
- Our 7 players compress back in `2-1-2-1` block toward our goal (`GK` narrows angle, `LCB/RCB` close shooting lane, `CM` screens central pass, `LAM/RAM` tuck inward, `ST` holds counter outlet) and intercept/block the attack.

### Mode 5: Corner Kick Defense (`defense-corner`, Pro 7v7)
Sub-control: **Side** (`left` | `right`).
- Opponents attack from left (`(4, 5)`) or right (`(4, 95)`) defending corner.
- Professional 7v7 setup:
  - `GK` shades toward far post overseeing 6-yard area.
  - Ball-side CB (`LCB` left / `RCB` right) guards near post to clear low crosses.
  - Far-side CB tightly marks opponent's main striker centrally.
  - `CM` patrols edge of penalty box blocking cutbacks / second balls.
  - Ball-side AM (`LAM` left / `RAM` right) pressures short corner option near ball.
  - Far-side AM marks midfield runner inside the box.
  - `ST` stays at the center circle to hold a defender back and launch a counter-attack once cleared.

### Mode 6: Throw-In Defense (`defense-throwin`, Pro 7v7)
Sub-control: **Side** (`left` | `right`).
- Opponent takes kick-in on left/right flank (`x ≈ 38`).
- **"Tam giác khóa trung lộ" (Triangle Inside-Lock)**:
  - Nearest wide player (`LCB`/`LAM` left or `RCB`/`RAM` right) closes within ~2m of ball, blocking inward passing angle so opponent can only play backward.
  - `CM` and same-side partner mark nearest receiving lanes 1v1.
  - Far-side CB & AM tuck toward central goal axis to stop through-balls.
  - `ST` cuts off back-pass to opponent GK.

### Mode 7 & 8 (Recommended Additions):
- **Phản công nhanh (`counter-attack`)**: `GK` or `LCB/RCB` wins ball → 1-touch outlet to `CM` / wide `LAM|RAM` → 2v1 sprint vs retreating defenders → through-ball to `ST` → goal!
- **Phát bóng từ Thủ môn (`goal-kick`)**: Opponents press high → `LCB` & `RCB` split wide outside penalty box, `CM` drops into pocket → `GK` plays out safely to `LCB`/`RCB` → up the wing to `LAM`/`RAM` → `ST`.

---

## 3. Shared Data Structure & Engine Design

All tactical scenario builders live cleanly in `shared/tactics/`:
- `shared/types/tactics.ts`:
  - `TacticId`: `'activity-zones' | 'attack-buildup' | 'attack-throwin' | 'attack-corner' | 'defense-open' | 'defense-corner' | 'defense-throwin' | 'counter-attack' | 'goal-kick'`
  - `PitchSide`: `'left' | 'right'`
  - `ThrowInZone`: `'own-half' | 'opp-mid' | 'opp-final'`
  - `PitchPoint`: `{ x: number; y: number }`
  - `OpponentToken`: `{ id: string; label: string; x: number; y: number }`
  - `TacticArrow`: `{ from: PitchPoint; to: PitchPoint; kind: 'pass' | 'run' | 'shot' }`
  - `TacticStep`: `{ index: number; title: string; description: string; players: Record<FormationSlot, PitchPoint>; opponents: OpponentToken[]; ball: PitchPoint; ballHolder?: FormationSlot | string; arrows: TacticArrow[]; isGoal?: boolean; isIntercept?: boolean }`
  - `TacticSequence`: `{ id: TacticId; title: string; summary: string; forceShowOpponents: boolean; steps: TacticStep[] }`
- `shared/tactics/zones.ts`: `ACTIVITY_ZONES: Record<FormationSlot, ActivityZoneMeta>` (ellipses + Vietnamese role explanations).
- `shared/tactics/scenarios.ts`: Pure deterministic-friendly generator `generateTacticSequence(options, rng = Math.random): TacticSequence` producing all 8 animated scenarios cleanly from shared helpers (`shiftFormationForWing`, `defaultFormationPoints`, `interpolateOpponents`).

---

## 4. UI Controls & Playback Architecture

- **Opponent Visibility Toggle**:
  - Controlled by `showOpponents` boolean (`true` by default).
  - In Defense scenarios (`defense-open`, `defense-corner`, `defense-throwin`), opponents are always visible (`forceShowOpponents: true`) because they are integral to the tactic; in Attack/Set-piece scenarios, toggling `showOpponents` hides/shows the 7 opponent tokens instantly.
- **Playback State (`app/composables/useTacticSimulation.ts`)**:
  - Manages `activeMode: 'idle' | 'zones' | 'scenario'`, `selectedTactic`, `side`, `throwInZone`, `showOpponents`, `selectedZoneSlot`, `sequence`, `currentStepIndex`, `isPlaying`, `playbackSpeed` (`1x` / `0.7x` slow for beginners).
  - Auto-advance timer (`setInterval` / `setTimeout`, 1600ms per step at `1x`, paused automatically when `document.hidden` or on unmount), plus **Step Prev / Play-Pause / Step Next / Replay (Re-roll random branch)** buttons.
- **Pitch Visual Integration (`TacticalPitch.vue` + `SimulationOverlaySvg.vue` + `SimulationToolbar.vue`)**:
  - When `activeMode === 'idle'`: `TacticalPitch.vue` behaves identically to V1 (static `2-1-2-1`, empty slots trigger `SlotAssignModal`, occupied slots trigger `PlayerDetailModal`).
  - When `activeMode === 'zones'`: displays `SimulationZoneOverlay` inside the `1000×620` SVG + clicking any slot selects its zone explanation.
  - When `activeMode === 'scenario'`: moves all 7 player buttons smoothly to `step.players[slot]`, renders optional 7 opponent markers (`Đ1..Đ7`), animates SVG dashed arrows (`pass` yellow-white, `run` sky-cyan, `shot` coral-gold), animates the soccer ball (`step.ball`) + goal celebration pulse on `step.isGoal`.
  - All controls fit cleanly inside `[data-pitch-shell]` (compact top trigger pill + bottom collapsible caption/playback strip) so Fullscreen stays `100%` fitted with zero unintended scrollbars.
