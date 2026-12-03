export const FORMATION_SLOTS = ['GK', 'LCB', 'RCB', 'CM', 'LAM', 'RAM', 'ST'] as const

export type FormationSlot = (typeof FORMATION_SLOTS)[number]

export interface FormationSlotMeta {
  slot: FormationSlot
  label: string
  shortHint: string
  /** Horizontal percentage (0-100) from left goal (0) to right goal (100) */
  x: number
  /** Vertical percentage (0-100) from top touchline (0) to bottom touchline (100) */
  y: number
}

export const FORMATION_2121: readonly FormationSlotMeta[] = [
  {
    slot: 'GK',
    label: 'Thủ môn',
    shortHint: 'Chốt chặn cuối, phát bóng lên 2 trung vệ',
    x: 10,
    y: 50,
  },
  {
    slot: 'LCB',
    label: 'Trung vệ trái',
    shortHint: 'Bọc lót cánh trái, giữ cự ly cùng RCB',
    x: 29,
    y: 28,
  },
  {
    slot: 'RCB',
    label: 'Trung vệ phải',
    shortHint: 'Bọc lót cánh phải, phát động tấn công',
    x: 29,
    y: 72,
  },
  {
    slot: 'CM',
    label: 'Tiền vệ trung tâm',
    shortHint: 'Giữ nhịp, thu hồi bóng và nối 2 tuyến',
    x: 50,
    y: 50,
  },
  {
    slot: 'LAM',
    label: 'Tiền vệ công trái',
    shortHint: 'Bám biên trái, phối hợp cùng CM và ST',
    x: 71,
    y: 27,
  },
  {
    slot: 'RAM',
    label: 'Tiền vệ công phải',
    shortHint: 'Bám biên phải, cắt vào trung lộ sút hoặc chuyền',
    x: 71,
    y: 73,
  },
  {
    slot: 'ST',
    label: 'Tiền đạo cắm',
    shortHint: 'Làm tường, chạy chỗ và dứt điểm',
    x: 88,
    y: 50,
  },
] as const

export const PREFERRED_POSITION_OPTIONS = [
  { value: 'GK', label: 'Thủ môn (GK)' },
  { value: 'CB', label: 'Trung vệ (CB)' },
  { value: 'CM', label: 'Tiền vệ giữa (CM)' },
  { value: 'AM', label: 'Tiền vệ công (AM)' },
  { value: 'ST', label: 'Tiền đạo (ST)' },
] as const

export const DOMINANT_FOOT_OPTIONS = [
  { value: 'right', label: 'Chân phải' },
  { value: 'left', label: 'Chân trái' },
  { value: 'both', label: 'Hai chân' },
] as const

export const STRENGTH_OPTIONS = [
  'Tốc độ',
  'Chuyền thoáng',
  'Dứt điểm',
  'Giữ nhịp',
  'Tranh chấp tốt',
  'Đọc tình huống',
  'Thể lực bền',
  'Phản xạ nhanh',
] as const
