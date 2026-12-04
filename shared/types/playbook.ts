import { z } from 'zod'
import {
  FORMATION_SLOTS,
  type FormationSlot,
  STRENGTH_OPTIONS,
} from '#shared/constants/formation'

export const PreferredPositionSchema = z.enum(['GK', 'CB', 'CM', 'AM', 'ST'])
export type PreferredPosition = z.infer<typeof PreferredPositionSchema>

export const DominantFootSchema = z.enum(['right', 'left', 'both'])
export type DominantFoot = z.infer<typeof DominantFootSchema>

const DATA_IMAGE_REGEX = /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/

export const AvatarSchema = z
  .string()
  .trim()
  .refine((val) => {
    if (val === '') return true
    if (val.startsWith('data:')) {
      return val.length <= 48_000 && DATA_IMAGE_REGEX.test(val)
    }
    if (val.length > 500) return false
    try {
      const parsed = new URL(val)
      return parsed.protocol === 'https:'
    } catch {
      return false
    }
  }, 'Ảnh đại diện phải là URL https:// (tối đa 500 ký tự) hoặc ảnh nén hợp lệ (tối đa ~35KB).')

const StrengthItemSchema = z.enum(STRENGTH_OPTIONS)

const PlayerBaseFields = {
  name: z.string().trim().min(2, 'Tên cầu thủ tối thiểu 2 ký tự').max(40, 'Tên tối đa 40 ký tự'),
  nickname: z.string().trim().max(25, 'Biệt danh tối đa 25 ký tự'),
  number: z.number().int('Số áo phải là số nguyên').min(1, 'Số áo từ 1-99').max(99, 'Số áo từ 1-99'),
  preferredPosition: PreferredPositionSchema,
  dominantFoot: DominantFootSchema,
  strengths: z.array(StrengthItemSchema).max(4, 'Chọn tối đa 4 điểm mạnh'),
  bio: z.string().trim().max(350, 'Mô tả tối đa 350 ký tự'),
  avatar: AvatarSchema,
}

export const CreatePlayerSchema = z.object({
  name: PlayerBaseFields.name,
  nickname: PlayerBaseFields.nickname.optional().default(''),
  number: PlayerBaseFields.number,
  preferredPosition: PlayerBaseFields.preferredPosition,
  dominantFoot: PlayerBaseFields.dominantFoot.default('right'),
  strengths: PlayerBaseFields.strengths.default([]),
  bio: PlayerBaseFields.bio.default(''),
  avatar: PlayerBaseFields.avatar.default(''),
})

export type CreatePlayerInput = z.infer<typeof CreatePlayerSchema>

export const UpdatePlayerSchema = z
  .object(PlayerBaseFields)
  .partial()
  .refine(
    (obj) => Object.keys(obj).length > 0,
    'Cần ít nhất một trường để cập nhật.',
  )
export type UpdatePlayerInput = z.infer<typeof UpdatePlayerSchema>

export interface Player {
  id: string
  name: string
  nickname: string
  number: number
  preferredPosition: PreferredPosition
  dominantFoot: DominantFoot
  strengths: string[]
  bio: string
  avatar: string
  createdAt: string
  updatedAt: string
}

export type LineupSlots = Record<FormationSlot, string | null>
export type LineupReserves = Record<FormationSlot, string[]>

export const LineupSlotsSchema = z
  .object({
    GK: z.string().trim().min(1).nullable(),
    LCB: z.string().trim().min(1).nullable(),
    RCB: z.string().trim().min(1).nullable(),
    CM: z.string().trim().min(1).nullable(),
    LAM: z.string().trim().min(1).nullable(),
    RAM: z.string().trim().min(1).nullable(),
    ST: z.string().trim().min(1).nullable(),
  })
  .refine((slots) => {
    const assigned = FORMATION_SLOTS.map((slot) => slots[slot]).filter((id): id is string => id !== null)
    return new Set(assigned).size === assigned.length
  }, 'Một cầu thủ không thể đứng ở hai vị trí cùng lúc.')

const reserveListSchema = z.array(z.string().trim().min(1)).default([])

export const LineupReservesSchema = z.object({
  GK: reserveListSchema,
  LCB: reserveListSchema,
  RCB: reserveListSchema,
  CM: reserveListSchema,
  LAM: reserveListSchema,
  RAM: reserveListSchema,
  ST: reserveListSchema,
})

export function createEmptyLineup(): LineupSlots {
  return {
    GK: null,
    LCB: null,
    RCB: null,
    CM: null,
    LAM: null,
    RAM: null,
    ST: null,
  }
}

export function createEmptyReserves(): LineupReserves {
  return {
    GK: [],
    LCB: [],
    RCB: [],
    CM: [],
    LAM: [],
    RAM: [],
    ST: [],
  }
}

export function normalizeReserves(raw?: Partial<Record<FormationSlot, unknown>> | null): LineupReserves {
  const out = createEmptyReserves()
  if (!raw) return out
  for (const slot of FORMATION_SLOTS) {
    const val = raw[slot]
    if (Array.isArray(val)) {
      out[slot] = val.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
    }
  }
  return out
}

export const LineupUpdateSchema = z
  .object({
    slots: LineupSlotsSchema,
    reserves: LineupReservesSchema.optional().default(createEmptyReserves),
  })
  .refine((data) => {
    const seen = new Set<string>()
    for (const slot of FORMATION_SLOTS) {
      const starter = data.slots[slot]
      if (starter) {
        if (seen.has(starter)) return false
        seen.add(starter)
      }
      for (const sub of data.reserves[slot]) {
        if (seen.has(sub)) return false
        seen.add(sub)
      }
    }
    return true
  }, 'Một cầu thủ không thể vừa đá chính hoặc dự bị ở nhiều vị trí cùng lúc.')

export interface SquadMeta {
  version: number
  updatedAt: string
}

export interface SquadSnapshot {
  version: number
  updatedAt: string
  lineup: LineupSlots
  reserves?: LineupReserves
  players: Player[]
}

export const AdminVerifySchema = z.object({
  key: z.string().trim().min(1, 'Vui lòng nhập mã quản trị').max(200),
})

export const AiBioRequestSchema = z.object({
  name: z.string().trim().min(1).max(40),
  nickname: z.string().trim().max(25).optional().default(''),
  preferredPosition: PreferredPositionSchema,
  dominantFoot: DominantFootSchema.optional().default('right'),
  strengths: z.array(StrengthItemSchema).max(4).optional().default([]),
})
export type AiBioRequest = z.infer<typeof AiBioRequestSchema>

export const AiBioOutputTextSchema = z.string().trim().min(10).max(350)

export const AiBioResponseSchema = z.object({
  bio: AiBioOutputTextSchema,
  provider: z.enum(['gemini', 'groq', 'openrouter']),
  cached: z.boolean(),
})
export type AiBioResponse = z.infer<typeof AiBioResponseSchema>
