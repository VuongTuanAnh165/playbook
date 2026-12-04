import { randomUUID } from 'node:crypto'
import type { Firestore } from 'firebase-admin/firestore'
import { FORMATION_SLOTS } from '#shared/constants/formation'
import {
  createEmptyLineup,
  createEmptyReserves,
  normalizeReserves,
  type CreatePlayerInput,
  type LineupReserves,
  type LineupSlots,
  type Player,
  type SquadMeta,
  type SquadSnapshot,
  type UpdatePlayerInput,
} from '#shared/types/playbook'
import { createWarmCache } from './warmCache'
import { throwApiError } from './httpError'
import { formatWaitDuration } from './rateLimiter'

export const PLAYBOOK_PLAYERS_COLLECTION = 'playbook_players'
export const PLAYBOOK_CONFIG_COLLECTION = 'playbook_config'
export const PLAYBOOK_META_DOC = 'meta'
export const PLAYBOOK_LINEUP_DOC = 'lineup'

export interface SquadTx {
  getMeta: () => Promise<SquadMeta | null>
  getLineup: () => Promise<LineupSlots | null>
  getPlayer: (id: string) => Promise<Player | null>
  listPlayers: () => Promise<Player[]>
  setMeta: (meta: SquadMeta) => void
  setLineup: (lineup: LineupSlots) => void
  setPlayer: (player: Player) => void
  deletePlayer: (id: string) => void
}

export interface SquadStore {
  readMeta: () => Promise<SquadMeta | null>
  ensureMetaAndLineup: (nowIso: string) => Promise<{ meta: SquadMeta; lineup: LineupSlots }>
  listPlayers: () => Promise<Player[]>
  readLineup: () => Promise<LineupSlots | null>
  runTransaction: <T>(fn: (tx: SquadTx) => Promise<T>) => Promise<T>
}

export interface UpdatePlayerOptions {
  /** When set (non-admin), blocks re-editing an already-edited player within this cooldown (ms) */
  publicEditCooldownMs?: number
}

export interface SquadRepo {
  getMeta: () => Promise<SquadMeta>
  getSquad: (minVersion?: number) => Promise<SquadSnapshot>
  createPlayer: (input: CreatePlayerInput) => Promise<{ player: Player; squad: SquadSnapshot }>
  updatePlayer: (
    id: string,
    patch: UpdatePlayerInput,
    options?: UpdatePlayerOptions,
  ) => Promise<{ player: Player; squad: SquadSnapshot }>
  deletePlayer: (id: string) => Promise<SquadSnapshot>
  updateLineup: (slots: LineupSlots, reserves?: LineupReserves) => Promise<SquadSnapshot>
}

type StoredLineup = LineupSlots & { reserves?: Partial<LineupReserves> }

function extractLineupAndReserves(raw: StoredLineup | null): {
  lineup: LineupSlots
  reserves: LineupReserves
} {
  if (!raw) {
    return { lineup: createEmptyLineup(), reserves: createEmptyReserves() }
  }
  const lineup = createEmptyLineup()
  for (const slot of FORMATION_SLOTS) {
    lineup[slot] = raw[slot] ?? null
  }
  return {
    lineup,
    reserves: normalizeReserves(raw.reserves),
  }
}

function packLineupDoc(lineup: LineupSlots, reserves: LineupReserves): StoredLineup {
  return { ...lineup, reserves }
}

export function sortPlayers(players: Player[]): Player[] {
  return [...players].sort((a, b) => {
    if (a.number !== b.number) return a.number - b.number
    return a.name.localeCompare(b.name, 'vi')
  })
}

export function createFirestoreSquadStore(db: Firestore): SquadStore {
  const playersCol = db.collection(PLAYBOOK_PLAYERS_COLLECTION)
  const metaRef = db.collection(PLAYBOOK_CONFIG_COLLECTION).doc(PLAYBOOK_META_DOC)
  const lineupRef = db.collection(PLAYBOOK_CONFIG_COLLECTION).doc(PLAYBOOK_LINEUP_DOC)

  return {
    async readMeta() {
      const snap = await metaRef.get()
      return snap.exists ? (snap.data() as SquadMeta) : null
    },
    async ensureMetaAndLineup(nowIso: string) {
      return db.runTransaction(async (t) => {
        const [metaSnap, lineupSnap] = await Promise.all([t.get(metaRef), t.get(lineupRef)])
        const meta: SquadMeta = metaSnap.exists
          ? (metaSnap.data() as SquadMeta)
          : { version: 1, updatedAt: nowIso }
        const lineup: LineupSlots = lineupSnap.exists
          ? (lineupSnap.data() as LineupSlots)
          : createEmptyLineup()
        if (!metaSnap.exists) t.set(metaRef, meta)
        if (!lineupSnap.exists) t.set(lineupRef, lineup)
        return { meta, lineup }
      })
    },
    async listPlayers() {
      const snap = await playersCol.get()
      return snap.docs.map((d) => d.data() as Player)
    },
    async readLineup() {
      const snap = await lineupRef.get()
      return snap.exists ? (snap.data() as LineupSlots) : null
    },
    async runTransaction<T>(fn: (tx: SquadTx) => Promise<T>): Promise<T> {
      return db.runTransaction(async (t) => {
        const tx: SquadTx = {
          async getMeta() {
            const snap = await t.get(metaRef)
            return snap.exists ? (snap.data() as SquadMeta) : null
          },
          async getLineup() {
            const snap = await t.get(lineupRef)
            return snap.exists ? (snap.data() as LineupSlots) : null
          },
          async getPlayer(id: string) {
            const snap = await t.get(playersCol.doc(id))
            return snap.exists ? (snap.data() as Player) : null
          },
          async listPlayers() {
            const snap = await t.get(playersCol)
            return snap.docs.map((d) => d.data() as Player)
          },
          setMeta(meta) {
            t.set(metaRef, meta)
          },
          setLineup(lineup) {
            t.set(lineupRef, lineup)
          },
          setPlayer(player) {
            t.set(playersCol.doc(player.id), player)
          },
          deletePlayer(id) {
            t.delete(playersCol.doc(id))
          },
        }
        return fn(tx)
      })
    },
  }
}

export function createSquadRepo(store: SquadStore): SquadRepo {
  const metaCache = createWarmCache<SquadMeta>(3_000)
  const squadCache = createWarmCache<SquadSnapshot>(15_000)

  function updateCaches(snapshot: SquadSnapshot): void {
    metaCache.set({ version: snapshot.version, updatedAt: snapshot.updatedAt })
    squadCache.set(snapshot)
  }

  return {
    async getMeta(): Promise<SquadMeta> {
      const cached = metaCache.get()
      if (cached) return cached

      const existing = await store.readMeta()
      if (existing) {
        metaCache.set(existing)
        return existing
      }

      const nowIso = new Date().toISOString()
      const initialized = await store.ensureMetaAndLineup(nowIso)
      metaCache.set(initialized.meta)
      return initialized.meta
    },

    async getSquad(minVersion?: number): Promise<SquadSnapshot> {
      const cached = squadCache.get()
      if (cached && (!minVersion || cached.version >= minVersion)) {
        return cached
      }

      const nowIso = new Date().toISOString()
      const [metaExisting, lineupExisting, rawPlayers] = await Promise.all([
        store.readMeta(),
        store.readLineup(),
        store.listPlayers(),
      ])

      let meta = metaExisting
      let rawLineup: StoredLineup | null = lineupExisting as StoredLineup | null
      if (!meta || !rawLineup) {
        const ensured = await store.ensureMetaAndLineup(nowIso)
        meta = ensured.meta
        rawLineup = ensured.lineup as StoredLineup
      }

      const { lineup, reserves } = extractLineupAndReserves(rawLineup)
      const snapshot: SquadSnapshot = {
        version: meta.version,
        updatedAt: meta.updatedAt,
        lineup,
        reserves,
        players: sortPlayers(rawPlayers),
      }
      updateCaches(snapshot)
      return snapshot
    },

    async createPlayer(input: CreatePlayerInput): Promise<{ player: Player; squad: SquadSnapshot }> {
      const nowIso = new Date().toISOString()
      const result = await store.runTransaction(async (tx) => {
        const [meta, lineup, existingPlayers] = await Promise.all([
          tx.getMeta(),
          tx.getLineup(),
          tx.listPlayers(),
        ])

        const nextVersion = (meta?.version ?? 1) + 1
        const nextMeta: SquadMeta = { version: nextVersion, updatedAt: nowIso }
        const { lineup: nextLineup, reserves: nextReserves } = extractLineupAndReserves(lineup as StoredLineup | null)
        const player: Player = {
          id: randomUUID(),
          name: input.name,
          nickname: input.nickname ?? '',
          number: input.number,
          preferredPosition: input.preferredPosition,
          dominantFoot: input.dominantFoot,
          strengths: [...input.strengths],
          bio: input.bio,
          avatar: input.avatar,
          createdAt: nowIso,
          updatedAt: nowIso,
        }

        tx.setPlayer(player)
        tx.setMeta(nextMeta)
        if (!lineup) tx.setLineup(packLineupDoc(nextLineup, nextReserves))

        const squad: SquadSnapshot = {
          version: nextMeta.version,
          updatedAt: nextMeta.updatedAt,
          lineup: nextLineup,
          reserves: nextReserves,
          players: sortPlayers([...existingPlayers, player]),
        }
        return { player, squad }
      })

      updateCaches(result.squad)
      return result
    },

    async updatePlayer(
      id: string,
      patch: UpdatePlayerInput,
      options?: UpdatePlayerOptions,
    ): Promise<{ player: Player; squad: SquadSnapshot }> {
      const result = await store.runTransaction(async (tx) => {
        const [meta, lineup, existingPlayers] = await Promise.all([
          tx.getMeta(),
          tx.getLineup(),
          tx.listPlayers(),
        ])

        const current = existingPlayers.find((p) => p.id === id)
        if (!current) {
          throwApiError(404, 'PLAYER_NOT_FOUND', 'Không tìm thấy cầu thủ cần cập nhật.')
        }

        const nowMs = Date.now()
        const cooldownMs = options?.publicEditCooldownMs ?? 0
        if (cooldownMs > 0 && current.updatedAt !== current.createdAt) {
          const lastEditedMs = Date.parse(current.updatedAt)
          const elapsedMs = nowMs - lastEditedMs
          if (Number.isFinite(lastEditedMs) && elapsedMs < cooldownMs) {
            const waitMs = Math.max(1000, cooldownMs - Math.max(0, elapsedMs))
            throwApiError(
              429,
              'PLAYER_EDIT_COOLDOWN',
              `Hồ sơ cầu thủ này vừa được chỉnh sửa gần đây. Vui lòng thử lại sau ${formatWaitDuration(waitMs)} hoặc mở khóa Admin.`,
              { retryAfterSeconds: Math.ceil(waitMs / 1000) },
            )
          }
        }

        const safeUpdatedMs = Math.max(nowMs, (Date.parse(current.createdAt) || 0) + 1)
        const nowIso = new Date(safeUpdatedMs).toISOString()

        const updated: Player = {
          ...current,
          ...patch,
          strengths: patch.strengths ? [...patch.strengths] : [...current.strengths],
          updatedAt: nowIso,
        }

        const nextVersion = (meta?.version ?? 1) + 1
        const nextMeta: SquadMeta = { version: nextVersion, updatedAt: nowIso }
        const { lineup: nextLineup, reserves: nextReserves } = extractLineupAndReserves(lineup as StoredLineup | null)

        tx.setPlayer(updated)
        tx.setMeta(nextMeta)
        if (!lineup) tx.setLineup(packLineupDoc(nextLineup, nextReserves))

        const squad: SquadSnapshot = {
          version: nextMeta.version,
          updatedAt: nextMeta.updatedAt,
          lineup: nextLineup,
          reserves: nextReserves,
          players: sortPlayers(existingPlayers.map((p) => (p.id === id ? updated : p))),
        }
        return { player: updated, squad }
      })

      updateCaches(result.squad)
      return result
    },

    async deletePlayer(id: string): Promise<SquadSnapshot> {
      const nowIso = new Date().toISOString()
      const squad = await store.runTransaction(async (tx) => {
        const [meta, lineup, existingPlayers] = await Promise.all([
          tx.getMeta(),
          tx.getLineup(),
          tx.listPlayers(),
        ])

        const exists = existingPlayers.some((p) => p.id === id)
        if (!exists) {
          throwApiError(404, 'PLAYER_NOT_FOUND', 'Không tìm thấy cầu thủ cần xóa.')
        }

        const { lineup: nextLineup, reserves: nextReserves } = extractLineupAndReserves(lineup as StoredLineup | null)
        let lineupChanged = !lineup
        for (const slot of FORMATION_SLOTS) {
          if (nextLineup[slot] === id) {
            nextLineup[slot] = null
            lineupChanged = true
          }
          if (nextReserves[slot].includes(id)) {
            nextReserves[slot] = nextReserves[slot].filter((subId) => subId !== id)
            lineupChanged = true
          }
        }

        const nextVersion = (meta?.version ?? 1) + 1
        const nextMeta: SquadMeta = { version: nextVersion, updatedAt: nowIso }

        tx.deletePlayer(id)
        tx.setMeta(nextMeta)
        if (lineupChanged) tx.setLineup(packLineupDoc(nextLineup, nextReserves))

        return {
          version: nextMeta.version,
          updatedAt: nextMeta.updatedAt,
          lineup: nextLineup,
          reserves: nextReserves,
          players: sortPlayers(existingPlayers.filter((p) => p.id !== id)),
        }
      })

      updateCaches(squad)
      return squad
    },

    async updateLineup(
      slots: LineupSlots,
      reserves: LineupReserves = createEmptyReserves(),
    ): Promise<SquadSnapshot> {
      const nowIso = new Date().toISOString()
      const squad = await store.runTransaction(async (tx) => {
        const [meta, existingPlayers] = await Promise.all([tx.getMeta(), tx.listPlayers()])
        const validIds = new Set(existingPlayers.map((p) => p.id))

        for (const slot of FORMATION_SLOTS) {
          const playerId = slots[slot]
          if (playerId !== null && !validIds.has(playerId)) {
            throwApiError(
              422,
              'INVALID_LINEUP_PLAYER',
              `Cầu thủ ở vị trí ${slot} không tồn tại trong danh sách đội.`,
            )
          }
          for (const subId of reserves[slot]) {
            if (!validIds.has(subId)) {
              throwApiError(
                422,
                'INVALID_LINEUP_PLAYER',
                `Cầu thủ dự bị ở vị trí ${slot} không tồn tại trong danh sách đội.`,
              )
            }
          }
        }

        const nextVersion = (meta?.version ?? 1) + 1
        const nextMeta: SquadMeta = { version: nextVersion, updatedAt: nowIso }
        const nextLineup: LineupSlots = { ...slots }
        const nextReserves = normalizeReserves(reserves)

        tx.setLineup(packLineupDoc(nextLineup, nextReserves))
        tx.setMeta(nextMeta)

        return {
          version: nextMeta.version,
          updatedAt: nextMeta.updatedAt,
          lineup: nextLineup,
          reserves: nextReserves,
          players: sortPlayers(existingPlayers),
        }
      })

      updateCaches(squad)
      return squad
    },
  }
}
