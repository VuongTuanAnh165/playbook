import type { FormationSlot } from '#shared/constants/formation'

export type TacticId =
  | 'activity-zones'
  | 'attack-buildup'
  | 'attack-throwin'
  | 'attack-corner'
  | 'defense-open'
  | 'defense-corner'
  | 'defense-throwin'
  | 'counter-attack'
  | 'goal-kick'

export type PitchSide = 'left' | 'right'

export type ThrowInZone = 'own-half' | 'opp-mid' | 'opp-final'

export interface PitchPoint {
  /** Horizontal percentage (0..100) from left goal (0) to right goal (100) */
  x: number
  /** Vertical percentage (0..100) from top/left touchline (0) to bottom/right touchline (100) */
  y: number
}

export interface OpponentToken {
  id: string
  label: string
  x: number
  y: number
}

export interface TacticArrow {
  from: PitchPoint
  to: PitchPoint
  kind: 'pass' | 'run' | 'shot'
}

export interface TacticStep {
  index: number
  title: string
  description: string
  players: Record<FormationSlot, PitchPoint>
  opponents: OpponentToken[]
  ball: PitchPoint
  ballHolder?: FormationSlot | string
  arrows: TacticArrow[]
  isGoal?: boolean
  isIntercept?: boolean
}

export interface TacticSequence {
  id: Exclude<TacticId, 'activity-zones'>
  title: string
  summary: string
  forceShowOpponents: boolean
  steps: TacticStep[]
}

export interface TacticScenarioOption {
  id: TacticId
  label: string
  shortLabel: string
  category: 'zones' | 'attack' | 'defense' | 'transition'
  description: string
  supportsSide?: boolean
  supportsThrowInZone?: boolean
}

export interface ActivityZoneMeta {
  slot: FormationSlot
  color: string
  cx: number
  cy: number
  rx: number
  ry: number
  summary: string
  tips: string
}
