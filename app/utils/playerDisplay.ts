import {
  FORMATION_2121,
  FORMATION_SLOTS,
  type FormationSlot,
} from '#shared/constants/formation'
import type {
  DominantFoot,
  LineupReserves,
  LineupSlots,
  Player,
  PreferredPosition,
  SquadSnapshot,
} from '#shared/types/playbook'

export function getPlayerInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase()
  const secondLast = parts[parts.length - 2]![0] ?? ''
  const last = parts[parts.length - 1]![0] ?? ''
  return `${secondLast}${last}`.toUpperCase()
}

export function getPlayerDisplayName(player: Pick<Player, 'name' | 'nickname'>): string {
  const nick = player.nickname.trim()
  if (nick) return nick
  const parts = player.name.trim().split(/\s+/).filter(Boolean)
  if (parts.length <= 2) return parts.join(' ')
  return parts.slice(-2).join(' ')
}

export function findAssignedSlot(lineup: LineupSlots, playerId: string): FormationSlot | null {
  for (const slot of FORMATION_SLOTS) {
    if (lineup[slot] === playerId) return slot
  }
  return null
}

export function findReserveSlot(reserves: LineupReserves, playerId: string): FormationSlot | null {
  for (const slot of FORMATION_SLOTS) {
    if (reserves[slot]?.includes(playerId)) return slot
  }
  return null
}

export function isPlayerAssignedAnywhere(
  lineup: LineupSlots,
  reserves: LineupReserves,
  playerId: string,
  excludeSlot?: FormationSlot,
): boolean {
  for (const slot of FORMATION_SLOTS) {
    if (slot === excludeSlot) continue
    if (lineup[slot] === playerId || reserves[slot]?.includes(playerId)) {
      return true
    }
  }
  return false
}

export function countAssignedSlots(lineup: LineupSlots): number {
  return FORMATION_SLOTS.filter((slot) => lineup[slot] !== null).length
}

export function pickNewerSnapshot(
  first: SquadSnapshot | null,
  second: SquadSnapshot | null,
): SquadSnapshot | null {
  if (!first) return second
  if (!second) return first
  return second.version > first.version ? second : first
}

export function getSlotMeta(slot: FormationSlot) {
  return FORMATION_2121.find((item) => item.slot === slot)!
}

const POSITION_LABELS: Record<PreferredPosition, string> = {
  GK: 'Thủ môn',
  CB: 'Trung vệ',
  CM: 'Tiền vệ giữa',
  AM: 'Tiền vệ công',
  ST: 'Tiền đạo',
}

const FOOT_LABELS: Record<DominantFoot, string> = {
  right: 'Chân phải',
  left: 'Chân trái',
  both: 'Hai chân',
}

export function formatPreferredPosition(position: PreferredPosition): string {
  return POSITION_LABELS[position]
}

export function formatDominantFoot(foot: DominantFoot): string {
  return FOOT_LABELS[foot]
}

const SLOT_BADGE_CLASSES: Record<FormationSlot, string> = {
  GK: 'bg-gk-amber text-white',
  LCB: 'bg-blue-600 text-white',
  RCB: 'bg-blue-600 text-white',
  CM: 'bg-turf-dark text-white',
  LAM: 'bg-turf-dark text-white',
  RAM: 'bg-turf-dark text-white',
  ST: 'bg-red-600 text-white',
}

export function getSlotBadgeClass(slot: FormationSlot): string {
  return SLOT_BADGE_CLASSES[slot]
}
