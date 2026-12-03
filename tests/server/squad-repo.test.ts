import { describe, expect, it } from 'vitest'
import { createEmptyLineup, type LineupSlots, type Player, type SquadMeta } from '#shared/types/playbook'
import { createSquadRepo, type SquadStore, type SquadTx } from '#server/utils/squadRepo'

function createInMemoryStore(): SquadStore & { readMetaCalls: number } {
  let meta: SquadMeta | null = null
  let lineup: LineupSlots | null = null
  const players = new Map<string, Player>()

  const store: SquadStore & { readMetaCalls: number } = {
    readMetaCalls: 0,
    async readMeta() {
      store.readMetaCalls++
      return meta ? { ...meta } : null
    },
    async ensureMetaAndLineup(nowIso: string) {
      if (!meta) meta = { version: 1, updatedAt: nowIso }
      if (!lineup) lineup = createEmptyLineup()
      return { meta: { ...meta }, lineup: { ...lineup } }
    },
    async listPlayers() {
      return [...players.values()].map((p) => ({ ...p, strengths: [...p.strengths] }))
    },
    async readLineup() {
      return lineup ? { ...lineup } : null
    },
    async runTransaction<T>(fn: (tx: SquadTx) => Promise<T>): Promise<T> {
      const stagedMeta = { value: meta }
      const stagedLineup = { value: lineup }
      const stagedSets = new Map<string, Player>()
      const stagedDeletes = new Set<string>()

      const tx: SquadTx = {
        async getMeta() {
          return stagedMeta.value ? { ...stagedMeta.value } : null
        },
        async getLineup() {
          return stagedLineup.value ? { ...stagedLineup.value } : null
        },
        async getPlayer(id: string) {
          const found = players.get(id)
          return found ? { ...found, strengths: [...found.strengths] } : null
        },
        async listPlayers() {
          return [...players.values()].map((p) => ({ ...p, strengths: [...p.strengths] }))
        },
        setMeta(next) {
          stagedMeta.value = { ...next }
        },
        setLineup(next) {
          stagedLineup.value = { ...next }
        },
        setPlayer(player) {
          stagedSets.set(player.id, { ...player, strengths: [...player.strengths] })
        },
        deletePlayer(id) {
          stagedDeletes.add(id)
        },
      }

      const result = await fn(tx)
      meta = stagedMeta.value
      lineup = stagedLineup.value
      for (const [id, player] of stagedSets) players.set(id, player)
      for (const id of stagedDeletes) players.delete(id)
      return result
    },
  }
  return store
}

describe('createSquadRepo', () => {
  it('initializes meta and uses warm cache on subsequent getMeta calls', async () => {
    const store = createInMemoryStore()
    const repo = createSquadRepo(store)

    const m1 = await repo.getMeta()
    const m2 = await repo.getMeta()

    expect(m1.version).toBe(1)
    expect(m2.version).toBe(1)
    expect(store.readMetaCalls).toBe(1)
  })

  it('creates players sorted by jersey number then Vietnamese name and bumps version', async () => {
    const store = createInMemoryStore()
    const repo = createSquadRepo(store)

    const r1 = await repo.createPlayer({
      name: 'Minh Thư',
      nickname: '',
      number: 10,
      preferredPosition: 'CM',
      dominantFoot: 'right',
      strengths: ['Giữ nhịp'],
      bio: 'Chuyền tốt',
      avatar: '',
    })
    const r2 = await repo.createPlayer({
      name: 'Bình An',
      nickname: '',
      number: 7,
      preferredPosition: 'ST',
      dominantFoot: 'right',
      strengths: ['Dứt điểm'],
      bio: 'Sút tốt',
      avatar: '',
    })

    expect(r1.squad.version).toBe(2)
    expect(r2.squad.version).toBe(3)
    expect(r2.squad.players.map((p) => p.number)).toEqual([7, 10])
  })

  it('rejects unknown player IDs in updateLineup and succeeds for valid IDs', async () => {
    const store = createInMemoryStore()
    const repo = createSquadRepo(store)
    const created = await repo.createPlayer({
      name: 'Ngọc Hân',
      nickname: '',
      number: 1,
      preferredPosition: 'GK',
      dominantFoot: 'right',
      strengths: [],
      bio: '',
      avatar: '',
    })

    await expect(
      repo.updateLineup({ ...createEmptyLineup(), GK: 'missing-id' }),
    ).rejects.toMatchObject({ statusCode: 422 })

    const updated = await repo.updateLineup({ ...createEmptyLineup(), GK: created.player.id })
    expect(updated.lineup.GK).toBe(created.player.id)
    expect(updated.version).toBe(3)
  })

  it('enforces per-player public edit cooldown after first edit across all IPs unless admin', async () => {
    const store = createInMemoryStore()
    const repo = createSquadRepo(store)
    const { player } = await repo.createPlayer({
      name: 'Minh Anh',
      nickname: '',
      number: 14,
      preferredPosition: 'CM',
      dominantFoot: 'right',
      strengths: [],
      bio: '',
      avatar: '',
    })

    // First public edit after creation succeeds
    await repo.updatePlayer(player.id, { number: 15 }, { publicEditCooldownMs: 2 * 60 * 60 * 1000 })

    // Second public edit within cooldown fails with 429 regardless of IP
    await expect(
      repo.updatePlayer(player.id, { number: 16 }, { publicEditCooldownMs: 2 * 60 * 60 * 1000 }),
    ).rejects.toMatchObject({ statusCode: 429, data: { code: 'PLAYER_EDIT_COOLDOWN' } })

    // Admin edit (no publicEditCooldownMs) always succeeds
    const adminUpdated = await repo.updatePlayer(player.id, { number: 16 })
    expect(adminUpdated.player.number).toBe(16)
  })

  it('atomically clears assigned slot when deleting a player and throws 404 if missing', async () => {
    const store = createInMemoryStore()
    const repo = createSquadRepo(store)
    const { player } = await repo.createPlayer({
      name: 'Thảo Vy',
      nickname: '',
      number: 9,
      preferredPosition: 'ST',
      dominantFoot: 'left',
      strengths: ['Tốc độ'],
      bio: '',
      avatar: '',
    })
    await repo.updateLineup({ ...createEmptyLineup(), ST: player.id })

    const afterDelete = await repo.deletePlayer(player.id)
    expect(afterDelete.players).toHaveLength(0)
    expect(afterDelete.lineup.ST).toBeNull()
    expect(afterDelete.version).toBe(4)

    await expect(repo.deletePlayer('non-existent')).rejects.toMatchObject({ statusCode: 404 })
  })

  it('updates existing player fields, bumps version, and throws 404 for unknown ID', async () => {
    const store = createInMemoryStore()
    const repo = createSquadRepo(store)
    const { player } = await repo.createPlayer({
      name: 'Kim Chi',
      nickname: '',
      number: 5,
      preferredPosition: 'CB',
      dominantFoot: 'right',
      strengths: [],
      bio: '',
      avatar: '',
    })

    const updated = await repo.updatePlayer(player.id, { nickname: 'Chi Bông', number: 15 })
    expect(updated.player.nickname).toBe('Chi Bông')
    expect(updated.player.number).toBe(15)
    expect(updated.player.createdAt).toBe(player.createdAt)
    expect(updated.squad.version).toBe(3)

    await expect(repo.updatePlayer('nope', { number: 12 })).rejects.toMatchObject({ statusCode: 404 })
  })

  it('bypasses stale warm cache when getSquad is called with a higher minVersion', async () => {
    const store = createInMemoryStore()
    const repo1 = createSquadRepo(store)
    const repo2 = createSquadRepo(store)

    // Warm up repo1 at version 1
    const first = await repo1.getSquad()
    expect(first.version).toBe(1)

    // repo2 (another serverless instance) mutates store to version 2
    await repo2.createPlayer({
      name: 'Hải Yến',
      nickname: '',
      number: 11,
      preferredPosition: 'AM',
      dominantFoot: 'right',
      strengths: [],
      bio: '',
      avatar: '',
    })

    // Without minVersion, warm cache on repo1 still serves v1
    expect((await repo1.getSquad()).version).toBe(1)
    // With minVersion=2 (from ?v=2), repo1 bypasses stale warm cache and reads v2
    expect((await repo1.getSquad(2)).version).toBe(2)
  })
})
