# Spec Delta: Single-Screen Sidebar/Modals + Pitch Fullscreen & Zoom

Status: approved
Date: 2026-12-03
Base Spec: [2026-12-03-playbook-base-design.md](file:///d:/code/playbook/docs/superpowers/specs/2026-12-03-playbook-base-design.md)

## Objective
Reduce navigation friction by consolidating player creation, lineup configuration, roster browsing, and admin controls onto the single main screen (`/`) via a slide-over sidebar drawer and focused modals, while adding zoom (`100%–200%`) and fullscreen controls directly on the `2-1-2-1` pitch.

## New Behavior
1. **Pitch Controls Overlay (`TacticalPitch.vue`)**:
   - Top-right/top-left floating control pill with `>= 44×44px` buttons:
     - **Zoom Out (`-`)**, **Reset (`100%`)**, **Zoom In (`+`)**: `100%` to `200%` in `25%` steps. When zoomed `> 100%`, the inner pitch scales proportionally inside an `overflow-auto` viewport so all 7 percentage-positioned markers stay locked to their pitch coordinates.
     - **Fullscreen toggle**: Toggles `fixed inset-0 z-40` viewport-filling presentation (and invokes `document.documentElement.requestFullscreen()` when supported, gracefully falling back to CSS fullscreen on iOS Safari / unsupported browsers). Because modals teleport to `body` inside the same document, clicking players or slots while fullscreen keeps modals visible on top.
2. **Single-Screen Workflow (`/`)**:
   - Header provides direct triggers: **`+ Thêm cầu thủ`** (opens `PlayerFormModal`) and **`Đội hình & Danh sách`** (opens `SquadDrawer`).
   - Clicking an **empty slot** on the pitch opens `SlotAssignModal` to assign any registered player in 1 click (or create a new player and auto-assign to that slot).
   - Clicking an **occupied slot** opens `PlayerDetailModal` with quick actions: **"Đổi người"**, **"Gỡ khỏi sân"**, and **"Sửa"** (when Admin is unlocked).
   - `SquadDrawer` slides in with 2 tabs (`Xếp đội hình` using `LineupConfigurator` and `Danh sách` using `SquadRosterList`) plus the compact **Admin Mode** bar.
   - Visiting `/setup` redirects cleanly to `/?drawer=1` (or `/?slot=...`) so legacy links still open the drawer on `/`.

## Success Criteria
- All interactions (add player, assign/swap/remove slot, view player detail, admin unlock/edit/delete, zoom, fullscreen) work on `/` without navigating away.
- Zoom buttons clamp to `[100, 200]`, Fullscreen falls back safely if `requestFullscreen` is unavailable, and all modals remain operable in Fullscreen.
- `npm test`, `npm run lint`, `npm run typecheck`, and `npm run build` pass with 0 errors.
