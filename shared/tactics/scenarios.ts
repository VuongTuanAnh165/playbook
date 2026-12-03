import { FORMATION_2121, FORMATION_SLOTS, type FormationSlot } from '#shared/constants/formation'
import type {
  OpponentToken,
  PitchPoint,
  PitchSide,
  TacticId,
  TacticSequence,
  TacticStep,
  ThrowInZone,
} from '#shared/types/tactics'

const SLOT_LABELS_VI: Record<FormationSlot, string> = {
  GK: 'Thủ môn (GK)',
  LCB: 'Trung vệ trái (LCB)',
  RCB: 'Trung vệ phải (RCB)',
  CM: 'Tiền vệ giữa (CM)',
  LAM: 'Tiền vệ công trái (LAM)',
  RAM: 'Tiền vệ công phải (RAM)',
  ST: 'Tiền đạo (ST)',
}

const OPP_ATTACKING_BASE: OpponentToken[] = [
  { id: 'o1', label: 'Đ1', x: 92, y: 50 },
  { id: 'o2', label: 'Đ2', x: 76, y: 28 },
  { id: 'o3', label: 'Đ3', x: 76, y: 72 },
  { id: 'o4', label: 'Đ4', x: 58, y: 50 },
  { id: 'o5', label: 'Đ5', x: 42, y: 26 },
  { id: 'o6', label: 'Đ6', x: 42, y: 74 },
  { id: 'o7', label: 'Đ7', x: 24, y: 50 },
]

const OPP_DEFENDING_BASE: OpponentToken[] = [
  { id: 'o1', label: 'Đ1', x: 93, y: 50 },
  { id: 'o2', label: 'Đ2', x: 78, y: 30 },
  { id: 'o3', label: 'Đ3', x: 78, y: 70 },
  { id: 'o4', label: 'Đ4', x: 64, y: 50 },
  { id: 'o5', label: 'Đ5', x: 52, y: 28 },
  { id: 'o6', label: 'Đ6', x: 52, y: 72 },
  { id: 'o7', label: 'Đ7', x: 36, y: 50 },
]

export function defaultFormationPoints(): Record<FormationSlot, PitchPoint> {
  const map = {} as Record<FormationSlot, PitchPoint>
  for (const meta of FORMATION_2121) {
    map[meta.slot] = { x: meta.x, y: meta.y }
  }
  return map
}

function clampCoord(val: number): number {
  return Math.max(2, Math.min(98, Math.round(val * 10) / 10))
}

function withOverrides(
  base: Record<FormationSlot, PitchPoint>,
  overrides: Partial<Record<FormationSlot, PitchPoint>>,
): Record<FormationSlot, PitchPoint> {
  const next = {} as Record<FormationSlot, PitchPoint>
  for (const slot of FORMATION_SLOTS) {
    const pt = overrides[slot] ?? base[slot]
    next[slot] = { x: clampCoord(pt.x), y: clampCoord(pt.y) }
  }
  return next
}

function pickRandom<T>(items: readonly T[], rng: () => number): T {
  const idx = Math.min(items.length - 1, Math.max(0, Math.floor(rng() * items.length)))
  return items[idx]!
}

export function mirrorPointY(pt: PitchPoint): PitchPoint {
  return { x: pt.x, y: clampCoord(100 - pt.y) }
}

const MIRROR_SLOT_MAP: Record<FormationSlot, FormationSlot> = {
  GK: 'GK',
  LCB: 'RCB',
  RCB: 'LCB',
  CM: 'CM',
  LAM: 'RAM',
  RAM: 'LAM',
  ST: 'ST',
}

export function mirrorPlayersForRightSide(
  players: Record<FormationSlot, PitchPoint>,
): Record<FormationSlot, PitchPoint> {
  const mirrored = {} as Record<FormationSlot, PitchPoint>
  for (const slot of FORMATION_SLOTS) {
    const sourceSlot = MIRROR_SLOT_MAP[slot]
    mirrored[slot] = mirrorPointY(players[sourceSlot])
  }
  return mirrored
}

function mirrorSlotName(slotOrGoal?: FormationSlot | string): FormationSlot | string | undefined {
  if (!slotOrGoal) return slotOrGoal
  if (slotOrGoal in MIRROR_SLOT_MAP) {
    return MIRROR_SLOT_MAP[slotOrGoal as FormationSlot]
  }
  return slotOrGoal
}

function mirrorCopyToRight(text: string): string {
  return text
    .replaceAll('LCB', '__RCB__')
    .replaceAll('RCB', 'LCB')
    .replaceAll('__RCB__', 'RCB')
    .replaceAll('LAM', '__RAM__')
    .replaceAll('RAM', 'LAM')
    .replaceAll('__RAM__', 'RAM')
    .replaceAll('cánh trái', '__cánh_phải__')
    .replaceAll('cánh phải', 'cánh trái')
    .replaceAll('__cánh_phải__', 'cánh phải')
    .replaceAll('bên trái', '__bên_phải__')
    .replaceAll('bên phải', 'bên trái')
    .replaceAll('__bên_phải__', 'bên phải')
    .replaceAll('góc trái', 'góc phải')
}

function mirrorSequenceSide(seq: TacticSequence, side: PitchSide): TacticSequence {
  if (side === 'left') return seq
  return {
    ...seq,
    title: mirrorCopyToRight(seq.title),
    summary: mirrorCopyToRight(seq.summary),
    steps: seq.steps.map((step) => ({
      ...step,
      title: mirrorCopyToRight(step.title),
      description: mirrorCopyToRight(step.description),
      players: mirrorPlayersForRightSide(step.players),
      opponents: step.opponents.map((opp) => ({ ...opp, y: clampCoord(100 - opp.y) })),
      ball: mirrorPointY(step.ball),
      ballHolder: mirrorSlotName(step.ballHolder),
      arrows: step.arrows.map((a) => ({
        ...a,
        from: mirrorPointY(a.from),
        to: mirrorPointY(a.to),
      })),
    })),
  }
}

function shiftOpponents(overrides: Record<string, PitchPoint>, base = OPP_DEFENDING_BASE): OpponentToken[] {
  return base.map((opp) => {
    const next = overrides[opp.id]
    return next ? { ...opp, x: clampCoord(next.x), y: clampCoord(next.y) } : { ...opp }
  })
}

function buildAttackBuildup(rng: () => number): TacticSequence {
  const base = defaultFormationPoints()
  const firstTarget = pickRandom(['LCB', 'RCB', 'CM'] as const, rng)

  if (firstTarget === 'CM') {
    const p1 = withOverrides(base, {
      GK: { x: 10, y: 50 },
      LCB: { x: 26, y: 22 },
      RCB: { x: 26, y: 78 },
      CM: { x: 44, y: 50 },
      LAM: { x: 63, y: 22 },
      RAM: { x: 63, y: 78 },
      ST: { x: 78, y: 50 },
    })
    const p2 = withOverrides(p1, {
      LCB: { x: 35, y: 26 },
      RCB: { x: 35, y: 74 },
      CM: { x: 53, y: 50 },
      LAM: { x: 72, y: 22 },
      RAM: { x: 72, y: 78 },
      ST: { x: 82, y: 47 },
    })
    const p3 = withOverrides(p2, {
      CM: { x: 58, y: 50 },
      LAM: { x: 76, y: 28 },
      RAM: { x: 76, y: 72 },
      ST: { x: 85, y: 48 },
    })
    const goalPt: PitchPoint = { x: 98, y: 50 }
    const opps = shiftOpponents({
      o4: { x: 62, y: 58 },
      o5: { x: 58, y: 24 },
      o6: { x: 58, y: 76 },
      o2: { x: 82, y: 30 },
      o3: { x: 82, y: 70 },
    })

    return {
      id: 'attack-buildup',
      title: 'Tấn công trực diện qua trung lộ',
      summary: 'Thủ môn quan sát CM đứng thoáng nên phát bóng thẳng lên tuyến giữa rồi chọc khe cho ST.',
      forceShowOpponents: false,
      steps: [
        {
          index: 0,
          title: 'Bước 1: GK phát động bóng',
          description: 'GK cầm bóng, 2 trung vệ tách ra còn CM di chuyển vào khoảng trống giữa sân để nhận bóng.',
          players: p1,
          opponents: opps,
          ball: p1.GK,
          ballHolder: 'GK',
          arrows: [{ from: p1.GK, to: p2.CM, kind: 'pass' }],
        },
        {
          index: 1,
          title: 'Bước 2: Chuyền thẳng lên CM',
          description: 'CM nhận bóng thoáng, LAM và RAM dâng cao kéo hậu vệ biên ra để mở khe ở giữa cho ST.',
          players: p2,
          opponents: opps,
          ball: p2.CM,
          ballHolder: 'CM',
          arrows: [
            { from: p2.CM, to: p3.ST, kind: 'pass' },
            { from: p2.ST, to: p3.ST, kind: 'run' },
          ],
        },
        {
          index: 2,
          title: 'Bước 3: Chọc khe tới ST',
          description: 'ST thoát xuống trước vòng cấm nhận đường chọc khe của CM ở tư thế đối mặt khung thành.',
          players: p3,
          opponents: opps,
          ball: p3.ST,
          ballHolder: 'ST',
          arrows: [{ from: p3.ST, to: goalPt, kind: 'shot' }],
        },
        {
          index: 3,
          title: 'Bước 4: ST dứt điểm ghi bàn!',
          description: 'ST đặt lòng gọn gàng vào góc khung thành, hoàn tất pha tấn công 3 chạm cực nhanh.',
          players: p3,
          opponents: opps,
          ball: goalPt,
          ballHolder: 'GOAL',
          arrows: [],
          isGoal: true,
        },
      ],
    }
  }

  const secondTarget = pickRandom(['CM', 'LAM', 'RAM'] as const, rng)
  const cbSideOffset = firstTarget === 'LCB' ? -6 : 6
  const p1 = withOverrides(base, {
    LCB: { x: 26, y: 24 },
    RCB: { x: 26, y: 76 },
    CM: { x: 45, y: 50 + cbSideOffset / 2 },
    LAM: { x: 63, y: 24 },
    RAM: { x: 63, y: 76 },
    ST: { x: 78, y: 50 },
  })
  const p2 = withOverrides(p1, {
    [firstTarget]: { x: 34, y: firstTarget === 'LCB' ? 24 : 76 },
    CM: { x: 49, y: 50 + cbSideOffset },
    LAM: { x: 68, y: 23 },
    RAM: { x: 68, y: 77 },
  })
  const p3 = withOverrides(p2, {
    [secondTarget]:
      secondTarget === 'CM'
        ? { x: 56, y: 50 }
        : secondTarget === 'LAM'
          ? { x: 72, y: 22 }
          : { x: 72, y: 78 },
    ST: { x: 82, y: secondTarget === 'LAM' ? 42 : secondTarget === 'RAM' ? 58 : 50 },
  })
  const p4 = withOverrides(p3, {
    ST: { x: 85, y: 48 },
  })
  const goalPt: PitchPoint = { x: 98, y: 50 }
  const opps = shiftOpponents({
    o5: { x: 58, y: 28 },
    o6: { x: 58, y: 72 },
    o2: { x: 82, y: 32 },
    o3: { x: 82, y: 68 },
  })

  return {
    id: 'attack-buildup',
    title: `Tấn công qua ${firstTarget} → ${secondTarget}`,
    summary: `Bóng triển khai an toàn từ GK qua ${firstTarget}, đẩy lên ${secondTarget} rồi dứt điểm bởi ST.`,
    forceShowOpponents: false,
    steps: [
      {
        index: 0,
        title: `Bước 1: GK mở bóng sang ${firstTarget}`,
        description: `GK phát động sang ${SLOT_LABELS_VI[firstTarget]} đang đứng thoáng ở hành lang phòng ngự.`,
        players: p1,
        opponents: opps,
        ball: p1.GK,
        ballHolder: 'GK',
        arrows: [{ from: p1.GK, to: p2[firstTarget], kind: 'pass' }],
      },
      {
        index: 1,
        title: `Bước 2: ${firstTarget} đưa bóng lên ${secondTarget}`,
        description: `${firstTarget} dắt nhịp ngắn rồi chuyền lên cho ${SLOT_LABELS_VI[secondTarget]} đang di chuyển đón bóng.`,
        players: p2,
        opponents: opps,
        ball: p2[firstTarget],
        ballHolder: firstTarget,
        arrows: [{ from: p2[firstTarget], to: p3[secondTarget], kind: 'pass' }],
      },
      {
        index: 2,
        title: `Bước 3: ${secondTarget} kiến tạo cho ST`,
        description: `${secondTarget} quan sát nhanh và căng/chọc khe vào trung lộ đúng đà chạy của ST.`,
        players: p3,
        opponents: opps,
        ball: p3[secondTarget],
        ballHolder: secondTarget,
        arrows: [
          { from: p3[secondTarget], to: p4.ST, kind: 'pass' },
          { from: p3.ST, to: p4.ST, kind: 'run' },
        ],
      },
      {
        index: 3,
        title: 'Bước 4: ST đón bóng đối mặt',
        description: 'ST khống chế gọn gàng ngay mép vòng cấm 6m và mở góc sút.',
        players: p4,
        opponents: opps,
        ball: p4.ST,
        ballHolder: 'ST',
        arrows: [{ from: p4.ST, to: goalPt, kind: 'shot' }],
      },
      {
        index: 4,
        title: 'Bước 5: ST sút ghi bàn!',
        description: 'Cú dứt điểm hiểm hóc hạ gục thủ môn đối phương!',
        players: p4,
        opponents: opps,
        ball: goalPt,
        ballHolder: 'GOAL',
        arrows: [],
        isGoal: true,
      },
    ],
  }
}

function buildAttackThrowInLeft(zone: ThrowInZone, rng: () => number): TacticSequence {
  const goalPt: PitchPoint = { x: 98, y: 50 }
  const opps = OPP_DEFENDING_BASE

  if (zone === 'own-half') {
    const receiver = pickRandom(['CM', 'LAM', 'RAM', 'ST'] as const, rng)
    // Phương án A: LCB takes throw-in on left wing; RCB, CM, RAM shift left (smaller y than baseline 72, 50, 73)
    const p1: Record<FormationSlot, PitchPoint> = {
      GK: { x: 10, y: 46 },
      LCB: { x: 34, y: 4 },
      RCB: { x: 30, y: 56 },
      CM: { x: 44, y: 32 },
      LAM: { x: 56, y: 16 },
      RAM: { x: 58, y: 54 },
      ST: { x: 74, y: 34 },
    }
    const p2 = withOverrides(p1, {
      LCB: { x: 34, y: 18 },
      [receiver]:
        receiver === 'CM'
          ? { x: 48, y: 34 }
          : receiver === 'LAM'
            ? { x: 62, y: 16 }
            : receiver === 'RAM'
              ? { x: 62, y: 52 }
              : { x: 80, y: 36 },
      ST: receiver === 'ST' ? { x: 82, y: 38 } : { x: 84, y: 44 },
    })

    const steps: TacticStep[] = [
      {
        index: 0,
        title: 'Bước 1: LCB đá biên nửa sân nhà cánh trái',
        description: 'LCB đứng biên trái; RCB, CM và RAM xích sang phía bên trái để tạo lưới nhận bóng và bọc lót.',
        players: p1,
        opponents: opps,
        ball: p1.LCB,
        ballHolder: 'LCB',
        arrows: [{ from: p1.LCB, to: p2[receiver], kind: 'pass' }],
      },
    ]

    if (receiver === 'ST') {
      const pFinish = withOverrides(p2, { ST: { x: 90, y: 46 } })
      steps.push(
        {
          index: 1,
          title: 'Bước 2: Chuyền thẳng lên ST',
          description: 'LCB đá biên dài dọc hành lang trái thẳng lên cho ST xoay người băng xuống.',
          players: pFinish,
          opponents: opps,
          ball: pFinish.ST,
          ballHolder: 'ST',
          arrows: [{ from: pFinish.ST, to: goalPt, kind: 'shot' }],
        },
        {
          index: 2,
          title: 'Bước 3: ST dứt điểm ghi bàn!',
          description: 'ST dứt điểm ngay vào khung thành đối phương.',
          players: pFinish,
          opponents: opps,
          ball: goalPt,
          ballHolder: 'GOAL',
          arrows: [],
          isGoal: true,
        },
      )
    } else {
      const p3 = withOverrides(p2, { ST: { x: 89, y: 46 } })
      steps.push(
        {
          index: 1,
          title: `Bước 2: ${receiver} nhận bóng từ biên`,
          description: `${receiver} khống chế gọn và nhìn thấy ST đang bứt vào trung lộ.`,
          players: p2,
          opponents: opps,
          ball: p2[receiver],
          ballHolder: receiver,
          arrows: [
            { from: p2[receiver], to: p3.ST, kind: 'pass' },
            { from: p2.ST, to: p3.ST, kind: 'run' },
          ],
        },
        {
          index: 2,
          title: 'Bước 3: Chuyền tiếp cho ST',
          description: `${receiver} chọc khe lên cho ST ở sát mép vòng cấm.`,
          players: p3,
          opponents: opps,
          ball: p3.ST,
          ballHolder: 'ST',
          arrows: [{ from: p3.ST, to: goalPt, kind: 'shot' }],
        },
        {
          index: 3,
          title: 'Bước 4: ST sút ghi bàn!',
          description: 'Pha phối hợp đá biên sân nhà kết thúc bằng bàn thắng đẹp mắt!',
          players: p3,
          opponents: opps,
          ball: goalPt,
          ballHolder: 'GOAL',
          arrows: [],
          isGoal: true,
        },
      )
    }

    return {
      id: 'attack-throwin',
      title: 'Đá biên sân nhà — Cánh trái',
      summary: 'LCB đá biên trái, khối RCB-CM-RAM dịch sang trái hỗ trợ trước khi đưa bóng lên ST ghi bàn.',
      forceShowOpponents: false,
      steps,
    }
  }

  if (zone === 'opp-mid') {
    const receiver = pickRandom(['RAM', 'ST'] as const, rng)
    const p1: Record<FormationSlot, PitchPoint> = {
      GK: { x: 12, y: 48 },
      LCB: { x: 40, y: 24 },
      RCB: { x: 40, y: 56 },
      CM: { x: 56, y: 34 },
      LAM: { x: 64, y: 4 },
      RAM: { x: 74, y: 54 },
      ST: { x: 82, y: 32 },
    }
    const p2 = withOverrides(p1, {
      LAM: { x: 66, y: 18 },
      [receiver]: receiver === 'RAM' ? { x: 80, y: 56 } : { x: 88, y: 44 },
      ST: receiver === 'ST' ? { x: 89, y: 46 } : { x: 88, y: 40 },
    })

    const steps: TacticStep[] = [
      {
        index: 0,
        title: 'Bước 1: LAM đá biên giữa sân cánh trái',
        description: 'LAM đá biên; RCB, CM và RAM xích sang trái để giữ cự ly gần và khóa phản công.',
        players: p1,
        opponents: opps,
        ball: p1.LAM,
        ballHolder: 'LAM',
        arrows: [{ from: p1.LAM, to: p2[receiver], kind: 'pass' }],
      },
    ]

    if (receiver === 'ST') {
      steps.push(
        {
          index: 1,
          title: 'Bước 2: ST nhận bóng trước vòng cấm',
          description: 'LAM chuyền thẳng vào chân ST đang chạy cắt mặt trung vệ đối phương.',
          players: p2,
          opponents: opps,
          ball: p2.ST,
          ballHolder: 'ST',
          arrows: [{ from: p2.ST, to: goalPt, kind: 'shot' }],
        },
        {
          index: 2,
          title: 'Bước 3: ST dứt điểm ghi bàn!',
          description: 'ST dứt điểm nhanh gọn vào góc lưới!',
          players: p2,
          opponents: opps,
          ball: goalPt,
          ballHolder: 'GOAL',
          arrows: [],
          isGoal: true,
        },
      )
    } else {
      const p3 = withOverrides(p2, { ST: { x: 91, y: 48 } })
      steps.push(
        {
          index: 1,
          title: 'Bước 2: RAM nhận bóng mở cánh đối diện',
          description: 'RAM bất ngờ nhận bóng ở khoảng trống trung lộ lệch trái và đẩy tiếp vào cho ST.',
          players: p2,
          opponents: opps,
          ball: p2.RAM,
          ballHolder: 'RAM',
          arrows: [{ from: p2.RAM, to: p3.ST, kind: 'pass' }],
        },
        {
          index: 2,
          title: 'Bước 3: ST đón bóng dứt điểm',
          description: 'ST băng vào vòng cấm đối mặt thủ môn đối phương.',
          players: p3,
          opponents: opps,
          ball: p3.ST,
          ballHolder: 'ST',
          arrows: [{ from: p3.ST, to: goalPt, kind: 'shot' }],
        },
        {
          index: 3,
          title: 'Bước 4: ST ghi bàn!',
          description: 'Bóng vào lưới sau tình huống chuyển hướng cực nhanh!',
          players: p3,
          opponents: opps,
          ball: goalPt,
          ballHolder: 'GOAL',
          arrows: [],
          isGoal: true,
        },
      )
    }

    return {
      id: 'attack-throwin',
      title: 'Đá biên nửa sân đối phương — Cánh trái',
      summary: 'LAM đá biên trái, khối RCB-CM-RAM xích sang trái hỗ trợ rồi đưa bóng tới ST ghi bàn.',
      forceShowOpponents: false,
      steps,
    }
  }

  // opp-final: ST takes deep throw-in -> LAM or RAM scores
  const finisher = pickRandom(['LAM', 'RAM'] as const, rng)
  const p1: Record<FormationSlot, PitchPoint> = {
    GK: { x: 14, y: 48 },
    LCB: { x: 46, y: 26 },
    RCB: { x: 46, y: 56 },
    CM: { x: 64, y: 36 },
    LAM: { x: 78, y: 24 },
    RAM: { x: 80, y: 54 },
    ST: { x: 84, y: 4 },
  }
  const p2 = withOverrides(p1, {
    ST: { x: 84, y: 16 },
    [finisher]: { x: 88, y: finisher === 'LAM' ? 38 : 52 },
  })

  return {
    id: 'attack-throwin',
    title: 'Đá biên 1/3 cuối sân — Cánh trái',
    summary: `ST đá biên sát vòng cấm cánh trái cho ${finisher} băng vào dứt điểm ghi bàn.`,
    forceShowOpponents: false,
    steps: [
      {
        index: 0,
        title: 'Bước 1: ST đá biên sâu cánh trái',
        description: 'ST cầm bóng ở biên cuối sân; RCB, CM, RAM dịch sang trái sẵn sàng đón bóng bật hoặc dứt điểm.',
        players: p1,
        opponents: opps,
        ball: p1.ST,
        ballHolder: 'ST',
        arrows: [{ from: p1.ST, to: p2[finisher], kind: 'pass' }],
      },
      {
        index: 1,
        title: `Bước 2: ${finisher} băng vào vòng cấm`,
        description: `${finisher} tách người kèm, đón đường chuyền từ ST ở tư thế thuận lợi.`,
        players: p2,
        opponents: opps,
        ball: p2[finisher],
        ballHolder: finisher,
        arrows: [{ from: p2[finisher], to: goalPt, kind: 'shot' }],
      },
      {
        index: 2,
        title: `Bước 3: ${finisher} sút ghi bàn!`,
        description: 'Cú đệm bóng một chạm đưa bóng thẳng vào khung thành!',
        players: p2,
        opponents: opps,
        ball: goalPt,
        ballHolder: 'GOAL',
        arrows: [],
        isGoal: true,
      },
    ],
  }
}

function buildAttackCornerLeft(rng: () => number): TacticSequence {
  const finisher = pickRandom(['LAM', 'RAM'] as const, rng)
  const goalPt: PitchPoint = { x: 98, y: 50 }
  const opps = shiftOpponents({
    o1: { x: 96, y: 50 },
    o2: { x: 90, y: 36 },
    o3: { x: 90, y: 58 },
    o4: { x: 82, y: 44 },
  })
  const p1: Record<FormationSlot, PitchPoint> = {
    GK: { x: 14, y: 48 },
    LCB: { x: 52, y: 28 },
    RCB: { x: 50, y: 56 },
    CM: { x: 74, y: 36 },
    LAM: { x: 86, y: 34 },
    RAM: { x: 86, y: 54 },
    ST: { x: 96, y: 5 },
  }
  const p2 = withOverrides(p1, {
    [finisher]: { x: 90, y: finisher === 'LAM' ? 40 : 52 },
  })

  return {
    id: 'attack-corner',
    title: 'Đá phạt góc — Góc trái',
    summary: `ST treo bóng từ góc trái; khối RCB-CM-RAM dịch sang trái hỗ trợ, ${finisher} băng cắt ghi bàn.`,
    forceShowOpponents: false,
    steps: [
      {
        index: 0,
        title: 'Bước 1: ST chuẩn bị đá phạt góc trái',
        description: 'RCB, CM, RAM xích sang phía bên trái vừa bọc lót vừa canh bóng hai; LAM và RAM sẵn sàng lao vào vòng cấm.',
        players: p1,
        opponents: opps,
        ball: p1.ST,
        ballHolder: 'ST',
        arrows: [
          { from: p1.ST, to: p2[finisher], kind: 'pass' },
          { from: p1[finisher], to: p2[finisher], kind: 'run' },
        ],
      },
      {
        index: 1,
        title: `Bước 2: ${finisher} chọn đúng điểm rơi`,
        description: `${finisher} cắt mặt hậu vệ đối phương đón đường chuyền từ ST.`,
        players: p2,
        opponents: opps,
        ball: p2[finisher],
        ballHolder: finisher,
        arrows: [{ from: p2[finisher], to: goalPt, kind: 'shot' }],
      },
      {
        index: 2,
        title: `Bước 3: ${finisher} dứt điểm ghi bàn!`,
        description: 'Bóng đi căng vào lưới từ pha phối hợp phạt góc bài bản!',
        players: p2,
        opponents: opps,
        ball: goalPt,
        ballHolder: 'GOAL',
        arrows: [],
        isGoal: true,
      },
    ],
  }
}

function buildDefenseOpen(): TacticSequence {
  const s1Players: Record<FormationSlot, PitchPoint> = {
    GK: { x: 9, y: 50 },
    LCB: { x: 30, y: 28 },
    RCB: { x: 30, y: 72 },
    CM: { x: 48, y: 50 },
    LAM: { x: 64, y: 26 },
    RAM: { x: 64, y: 74 },
    ST: { x: 76, y: 50 },
  }
  const s1Opp = shiftOpponents(
    {
      o1: { x: 92, y: 50 },
      o2: { x: 76, y: 28 },
      o3: { x: 76, y: 72 },
      o4: { x: 60, y: 50 },
      o5: { x: 48, y: 24 },
      o6: { x: 48, y: 76 },
      o7: { x: 36, y: 50 },
    },
    OPP_ATTACKING_BASE,
  )

  const s2Players: Record<FormationSlot, PitchPoint> = {
    GK: { x: 7, y: 48 },
    LCB: { x: 22, y: 34 },
    RCB: { x: 24, y: 64 },
    CM: { x: 34, y: 46 },
    LAM: { x: 42, y: 24 },
    RAM: { x: 44, y: 66 },
    ST: { x: 54, y: 48 },
  }
  const s2Opp = shiftOpponents(
    {
      o4: { x: 46, y: 34 },
      o5: { x: 36, y: 18 },
      o6: { x: 38, y: 72 },
      o7: { x: 26, y: 46 },
    },
    s1Opp,
  )

  const s3Players: Record<FormationSlot, PitchPoint> = {
    GK: { x: 6, y: 50 },
    LCB: { x: 18, y: 38 },
    RCB: { x: 18, y: 60 },
    CM: { x: 28, y: 48 },
    LAM: { x: 34, y: 28 },
    RAM: { x: 36, y: 66 },
    ST: { x: 48, y: 50 },
  }
  const s3Opp = shiftOpponents(
    {
      o5: { x: 32, y: 22 },
      o7: { x: 23, y: 46 },
    },
    s2Opp,
  )

  return {
    id: 'defense-open',
    title: 'Phòng thủ bóng sống (Khối 2-1-2-1)',
    summary: 'Khi đối thủ lên bóng, cả đội co cự ly hẹp lại để khóa trung lộ và ép họ ra biên.',
    forceShowOpponents: true,
    steps: [
      {
        index: 0,
        title: 'Bước 1: Đối phương phát động tấn công',
        description: '7 cầu thủ đối phương đẩy bóng lên giữa sân (Đ4). ST áp nhẹ cản đường chuyền về, CM bắt đầu lùi che trục giữa.',
        players: s1Players,
        opponents: s1Opp,
        ball: { x: 60, y: 50 },
        ballHolder: 'o4',
        arrows: [{ from: { x: 60, y: 50 }, to: { x: 36, y: 18 }, kind: 'pass' }],
      },
      {
        index: 1,
        title: 'Bước 2: Co khối phòng thủ theo bóng',
        description: 'Bóng ra cánh trái (Đ5). LAM và LCB giữ cự ly chặn biên; CM, RCB và RAM lùi vào trục trung tâm để khóa đường chọc khe cho Đ7.',
        players: s2Players,
        opponents: s2Opp,
        ball: { x: 36, y: 18 },
        ballHolder: 'o5',
        arrows: [
          { from: s1Players.CM, to: s2Players.CM, kind: 'run' },
          { from: s1Players.LCB, to: s2Players.LCB, kind: 'run' },
          { from: { x: 36, y: 18 }, to: { x: 23, y: 46 }, kind: 'pass' },
        ],
      },
      {
        index: 2,
        title: 'Bước 3: Cắt bóng & phong tỏa hướng sút',
        description: 'LCB và CM khép kín tam giác trước vòng cấm, cắt đường chuyền vào cho Đ7 và giữ GK an toàn.',
        players: s3Players,
        opponents: s3Opp,
        ball: s3Players.CM,
        ballHolder: 'CM',
        arrows: [],
        isIntercept: true,
      },
    ],
  }
}

function buildDefenseCornerLeft(): TacticSequence {
  const s1Players: Record<FormationSlot, PitchPoint> = {
    GK: { x: 5, y: 55 },
    LCB: { x: 8, y: 37 },
    RCB: { x: 11, y: 52 },
    CM: { x: 18, y: 45 },
    LAM: { x: 10, y: 16 },
    RAM: { x: 13, y: 63 },
    ST: { x: 48, y: 48 },
  }
  const opps: OpponentToken[] = [
    { id: 'o1', label: 'Đ1', x: 88, y: 50 },
    { id: 'o2', label: 'Đ2', x: 44, y: 42 },
    { id: 'o3', label: 'Đ3', x: 42, y: 62 },
    { id: 'o4', label: 'Đ4', x: 22, y: 44 },
    { id: 'o5', label: 'Đ5', x: 4, y: 5 },
    { id: 'o6', label: 'Đ6', x: 15, y: 64 },
    { id: 'o7', label: 'Đ7', x: 13, y: 50 },
  ]
  const s2Players = withOverrides(s1Players, {
    LCB: { x: 10, y: 40 },
    RCB: { x: 12, y: 50 },
  })
  const s3Players = withOverrides(s2Players, {
    ST: { x: 54, y: 46 },
    LAM: { x: 22, y: 24 },
  })

  return {
    id: 'defense-corner',
    title: 'Phòng thủ phạt góc — Góc trái',
    summary: 'LCB chốt cột gần, RCB kèm tiền đạo Đ7, LAM áp sát góc, CM khóa tuyến hai và ST đứng giữa sân chờ phản công.',
    forceShowOpponents: true,
    steps: [
      {
        index: 0,
        title: 'Bước 1: Bố trí đội hình phòng thủ phạt góc',
        description: 'GK lệch nhẹ cột xa; LCB đứng cột gần cắt bóng sệt; RCB kèm sát Đ7; CM giữ rìa vòng cấm (chặn Đ4); ST đứng vòng tròn giữa sân kéo 2 hậu vệ đối thủ ở lại.',
        players: s1Players,
        opponents: opps,
        ball: { x: 4, y: 5 },
        ballHolder: 'o5',
        arrows: [{ from: { x: 4, y: 5 }, to: { x: 10, y: 40 }, kind: 'pass' }],
      },
      {
        index: 1,
        title: 'Bước 2: Phá bóng ở cột gần',
        description: 'Đối phương treo bóng vào trong, LCB chủ động băng ra cản phá dứt khoát trước khi Đ7 kịp chạm bóng.',
        players: s2Players,
        opponents: opps,
        ball: s2Players.LCB,
        ballHolder: 'LCB',
        arrows: [{ from: s2Players.LCB, to: s3Players.ST, kind: 'pass' }],
        isIntercept: true,
      },
      {
        index: 2,
        title: 'Bước 3: Giải vây lên cho ST phản công',
        description: 'Bóng được phá thẳng lên khu vực giữa sân nơi ST đang chờ sẵn để mở phản công.',
        players: s3Players,
        opponents: opps,
        ball: s3Players.ST,
        ballHolder: 'ST',
        arrows: [],
      },
    ],
  }
}

function buildDefenseThrowInLeft(): TacticSequence {
  const s1Players: Record<FormationSlot, PitchPoint> = {
    GK: { x: 8, y: 48 },
    LCB: { x: 26, y: 24 },
    RCB: { x: 24, y: 52 },
    CM: { x: 38, y: 28 },
    LAM: { x: 38, y: 14 },
    RAM: { x: 40, y: 56 },
    ST: { x: 56, y: 38 },
  }
  const opps: OpponentToken[] = [
    { id: 'o1', label: 'Đ1', x: 88, y: 50 },
    { id: 'o2', label: 'Đ2', x: 60, y: 32 },
    { id: 'o3', label: 'Đ3', x: 56, y: 66 },
    { id: 'o4', label: 'Đ4', x: 44, y: 28 },
    { id: 'o5', label: 'Đ5', x: 38, y: 4 },
    { id: 'o6', label: 'Đ6', x: 30, y: 18 },
    { id: 'o7', label: 'Đ7', x: 22, y: 42 },
  ]
  const s2Players = withOverrides(s1Players, {
    LAM: { x: 36, y: 12 },
    CM: { x: 40, y: 26 },
    LCB: { x: 28, y: 20 },
  })
  const s3Players = withOverrides(s2Players, {
    CM: { x: 42, y: 24 },
    ST: { x: 64, y: 36 },
  })

  return {
    id: 'defense-throwin',
    title: 'Phòng thủ đá biên — Cánh trái',
    summary: 'Tam giác LAM–CM–LCB khóa đường chuyền vào giữa, ép đối phương chuyền về hoặc cắt bóng.',
    forceShowOpponents: true,
    steps: [
      {
        index: 0,
        title: 'Bước 1: Lập tam giác khóa trung lộ',
        description: 'LAM áp sát cách biên ~2m che góc chuyền vào trong; CM kèm Đ4, LCB kèm Đ6, RCB & RAM bó vào bảo vệ trước vòng cấm.',
        players: s1Players,
        opponents: opps,
        ball: { x: 38, y: 4 },
        ballHolder: 'o5',
        arrows: [{ from: { x: 38, y: 4 }, to: { x: 44, y: 26 }, kind: 'pass' }],
      },
      {
        index: 1,
        title: 'Bước 2: Áp sát cắt đường chuyền',
        description: 'Do góc vào giữa bị LAM che kín, đối phương chuyền vội cho Đ4 và bị CM áp sát cướp ngay.',
        players: s2Players,
        opponents: opps,
        ball: s3Players.CM,
        ballHolder: 'CM',
        arrows: [{ from: s3Players.CM, to: s3Players.ST, kind: 'pass' }],
        isIntercept: true,
      },
      {
        index: 2,
        title: 'Bước 3: Chuyển sang tấn công',
        description: 'CM thu hồi bóng thành công và đẩy ngay lên cho ST phía trên.',
        players: s3Players,
        opponents: opps,
        ball: s3Players.ST,
        ballHolder: 'ST',
        arrows: [],
      },
    ],
  }
}

function buildCounterAttack(rng: () => number): TacticSequence {
  const wing = pickRandom(['LAM', 'RAM'] as const, rng)
  const wingY = wing === 'LAM' ? 24 : 76
  const opps = shiftOpponents({
    o1: { x: 92, y: 50 },
    o2: { x: 66, y: 30 },
    o3: { x: 66, y: 70 },
    o4: { x: 46, y: 48 },
    o5: { x: 34, y: 28 },
    o6: { x: 34, y: 72 },
    o7: { x: 24, y: 50 },
  })

  const p1: Record<FormationSlot, PitchPoint> = {
    GK: { x: 8, y: 50 },
    LCB: { x: 22, y: 34 },
    RCB: { x: 22, y: 66 },
    CM: { x: 36, y: 50 },
    LAM: { x: 52, y: 26 },
    RAM: { x: 52, y: 74 },
    ST: { x: 64, y: 48 },
  }
  const p2 = withOverrides(p1, {
    [wing]: { x: 68, y: wingY },
    ST: { x: 76, y: 48 },
    CM: { x: 48, y: 50 },
  })
  const p3 = withOverrides(p2, {
    [wing]: { x: 82, y: wingY },
    ST: { x: 88, y: 48 },
  })
  const goalPt: PitchPoint = { x: 98, y: 50 }

  return {
    id: 'counter-attack',
    title: `Phản công nhanh qua ${wing}`,
    summary: `Đoạt bóng sân nhà → đẩy thẳng lên ${wing} bứt tốc 2 đấu 1 cùng ST rồi dứt điểm trước khi đối thủ kịp về.`,
    forceShowOpponents: false,
    steps: [
      {
        index: 0,
        title: 'Bước 1: Đoạt bóng khi đối phương dâng cao',
        description: `GK hoặc trung vệ cắt bóng thành công; ${wing} lập tức bứt tốc vào khoảng trống sau lưng hậu vệ đối phương.`,
        players: p1,
        opponents: opps,
        ball: p1.LCB,
        ballHolder: 'LCB',
        arrows: [
          { from: p1.LCB, to: p2[wing], kind: 'pass' },
          { from: p1[wing], to: p2[wing], kind: 'run' },
        ],
        isIntercept: true,
      },
      {
        index: 1,
        title: `Bước 2: ${wing} và ST tạo thế 2 đấu 1`,
        description: `${wing} dẫn bóng tốc độ cao kéo hậu vệ cuối cùng của đối thủ ra biên, mở khoảng trống cho ST.`,
        players: p2,
        opponents: opps,
        ball: p2[wing],
        ballHolder: wing,
        arrows: [
          { from: p2[wing], to: p3.ST, kind: 'pass' },
          { from: p2.ST, to: p3.ST, kind: 'run' },
        ],
      },
      {
        index: 2,
        title: 'Bước 3: Căng ngang tới ST',
        description: 'ST nhận bóng thuận lợi ngay trước khung thành trống trải.',
        players: p3,
        opponents: opps,
        ball: p3.ST,
        ballHolder: 'ST',
        arrows: [{ from: p3.ST, to: goalPt, kind: 'shot' }],
      },
      {
        index: 3,
        title: 'Bước 4: ST sút ghi bàn!',
        description: 'Pha phản công 3 chạm hoàn hảo trước khi hàng thủ đối phương kịp lui về!',
        players: p3,
        opponents: opps,
        ball: goalPt,
        ballHolder: 'GOAL',
        arrows: [],
        isGoal: true,
      },
    ],
  }
}

function buildGoalKick(rng: () => number): TacticSequence {
  const side = pickRandom(['left', 'right'] as const, rng)
  const cb: FormationSlot = side === 'left' ? 'LCB' : 'RCB'
  const am: FormationSlot = side === 'left' ? 'LAM' : 'RAM'
  const cbY = side === 'left' ? 16 : 84
  const amY = side === 'left' ? 18 : 82

  const opps = shiftOpponents({
    o7: { x: 24, y: 50 },
    o5: { x: 34, y: 30 },
    o6: { x: 34, y: 70 },
    o4: { x: 46, y: 50 },
  })

  const p1: Record<FormationSlot, PitchPoint> = {
    GK: { x: 7, y: 50 },
    LCB: { x: 18, y: 16 },
    RCB: { x: 18, y: 84 },
    CM: { x: 34, y: 50 },
    LAM: { x: 56, y: 18 },
    RAM: { x: 56, y: 82 },
    ST: { x: 74, y: 50 },
  }
  const p2 = withOverrides(p1, {
    [cb]: { x: 24, y: cbY },
    [am]: { x: 60, y: amY },
  })
  const p3 = withOverrides(p2, {
    [am]: { x: 66, y: amY },
    ST: { x: 82, y: 48 },
  })

  return {
    id: 'goal-kick',
    title: `Phát bóng từ GK qua ${cb}`,
    summary: 'LCB & RCB tách sát hai biên để GK chuyền sệt an toàn, thoát áp lực pressing của đối phương.',
    forceShowOpponents: false,
    steps: [
      {
        index: 0,
        title: 'Bước 1: 2 trung vệ tách rộng sát biên',
        description: 'Khi GK phát bóng lên, LCB và RCB đứng rộng sát 2 mép vòng cấm để tránh bị tiền đạo Đ7 cướp bóng trước gôn.',
        players: p1,
        opponents: opps,
        ball: p1.GK,
        ballHolder: 'GK',
        arrows: [{ from: p1.GK, to: p2[cb], kind: 'pass' }],
      },
      {
        index: 1,
        title: `Bước 2: ${cb} nhận bóng và đẩy dọc biên`,
        description: `${cb} nhận đường chuyền sệt an toàn rồi đẩy thẳng lên dọc biên cho ${am} thoát pressing.`,
        players: p2,
        opponents: opps,
        ball: p2[cb],
        ballHolder: cb,
        arrows: [{ from: p2[cb], to: p3[am], kind: 'pass' }],
      },
      {
        index: 2,
        title: `Bước 3: ${am} mở hướng lên cho ST`,
        description: `Đội hình vượt qua lớp áp sát đầu tiên và sẵn sàng phối hợp tấn công lên ST.`,
        players: p3,
        opponents: opps,
        ball: p3[am],
        ballHolder: am,
        arrows: [{ from: p3[am], to: p3.ST, kind: 'pass' }],
      },
    ],
  }
}

export function generateTacticSequence(
  options: {
    id: Exclude<TacticId, 'activity-zones'>
    side?: PitchSide
    throwInZone?: ThrowInZone
  },
  rng: () => number = Math.random,
): TacticSequence {
  const side = options.side ?? 'left'
  const zone = options.throwInZone ?? 'own-half'

  switch (options.id) {
    case 'attack-buildup':
      return buildAttackBuildup(rng)
    case 'attack-throwin':
      return mirrorSequenceSide(buildAttackThrowInLeft(zone, rng), side)
    case 'attack-corner':
      return mirrorSequenceSide(buildAttackCornerLeft(rng), side)
    case 'defense-open':
      return buildDefenseOpen()
    case 'defense-corner':
      return mirrorSequenceSide(buildDefenseCornerLeft(), side)
    case 'defense-throwin':
      return mirrorSequenceSide(buildDefenseThrowInLeft(), side)
    case 'counter-attack':
      return buildCounterAttack(rng)
    case 'goal-kick':
      return buildGoalKick(rng)
  }
}
