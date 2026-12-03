import { describe, expect, it, vi } from 'vitest'
import { createEmptyLineup, type SquadSnapshot } from '#shared/types/playbook'
import { createWriteLimiter } from '#server/utils/rateLimiter'
import type { SquadRepo } from '#server/utils/squadRepo'
import {
  handleCreatePlayer,
  handleDeletePlayer,
  handleGetMeta,
  handleGetSquad,
  handleUpdateLineup,
  handleUpdatePlayer,
  handleVerifyAdmin,
} from '#server/utils/squadHandlers'

function makeFakeRepo(initialVersion = 3): SquadRepo {
  const snapshot: SquadSnapshot = {
    version: initialVersion,
    updatedAt: '2026-12-03T00:00:00.000Z',
    lineup: createEmptyLineup(),
    players: [
      {
        id: 'p1',
        name: 'Lan Anh',
        nickname: '',
        number: 10,
        preferredPosition: 'CM',
        dominantFoot: 'right',
        strengths: [],
        bio: '',
        avatar: '',
        createdAt: '2026-12-03T00:00:00.000Z',
        updatedAt: '2026-12-03T00:00:00.000Z',
      },
    ],
  }

  return {
    getMeta: vi.fn(async () => ({ version: snapshot.version, updatedAt: snapshot.updatedAt })),
    getSquad: vi.fn(async () => snapshot),
    createPlayer: vi.fn(async (input) => ({
      player: {
        ...snapshot.players[0]!,
        id: 'p2',
        name: input.name,
        number: input.number,
      },
      squad: { ...snapshot, version: snapshot.version + 1 },
    })),
    updatePlayer: vi.fn(async (id, patch) => ({
      player: { ...snapshot.players[0]!, id, ...patch },
      squad: { ...snapshot, version: snapshot.version + 1 },
    })),
    deletePlayer: vi.fn(async () => ({ ...snapshot, version: snapshot.version + 1, players: [] })),
    updateLineup: vi.fn(async (slots) => ({ ...snapshot, version: snapshot.version + 1, lineup: slots })),
  }
}

describe('squad HTTP handlers', () => {
  it('sets short s-maxage on GET /api/meta', async () => {
    const repo = makeFakeRepo(4)
    const res = await handleGetMeta(repo)
    expect(res.status).toBe(200)
    expect(res.headers['Cache-Control']).toBe('public, max-age=0, s-maxage=5, stale-while-revalidate=15')
    expect(res.body.version).toBe(4)
  })

  it('sets immutable Edge cache only when ?v matches current version, and no-store on mismatch', async () => {
    const repo = makeFakeRepo(5)

    const matched = await handleGetSquad(repo, '5')
    expect(matched.headers['Cache-Control']).toBe('public, max-age=60, s-maxage=86400, stale-while-revalidate=3600')
    expect(matched.headers.ETag).toBe('"v5"')

    const mismatched = await handleGetSquad(repo, '999')
    expect(mismatched.headers['Cache-Control']).toBe('no-store')
    expect(mismatched.headers.ETag).toBeUndefined()

    const noVersion = await handleGetSquad(repo, undefined)
    expect(noVersion.headers['Cache-Control']).toBe('public, max-age=0, s-maxage=5, stale-while-revalidate=15')
  })

  it('validates player creation payload and returns 201 on valid body', async () => {
    const repo = makeFakeRepo(1)
    await expect(handleCreatePlayer(repo, { name: 'A', number: 100 })).rejects.toMatchObject({ statusCode: 422 })

    const created = await handleCreatePlayer(repo, {
      name: 'Thu Hà',
      number: 8,
      preferredPosition: 'AM',
    })
    expect(created.status).toBe(201)
    expect(created.body.player.name).toBe('Thu Hà')
  })

  it('allows public PATCH with rate limit, bypasses limit for admin, and keeps DELETE admin-only', async () => {
    const repo = makeFakeRepo(2)
    const limiter = createWriteLimiter({ perIpMax: 1, windowMs: 3_600_000 })

    // Invalid admin key fails with 401
    await expect(
      handleUpdatePlayer(repo, 'p1', { number: 11 }, 'wrong-key', 'real-key', { clientIp: '1.1.1.1', limiter }),
    ).rejects.toMatchObject({ statusCode: 401 })
    expect(repo.updatePlayer).not.toHaveBeenCalled()

    // Public user without admin key can edit once
    const publicEdit = await handleUpdatePlayer(repo, 'p1', { number: 11 }, undefined, 'real-key', {
      clientIp: '1.1.1.1',
      limiter,
    })
    expect(publicEdit.status).toBe(200)

    // Second public edit from same IP within cooldown is blocked (429)
    await expect(
      handleUpdatePlayer(repo, 'p1', { number: 12 }, undefined, 'real-key', { clientIp: '1.1.1.1', limiter }),
    ).rejects.toMatchObject({ statusCode: 429 })

    // Admin bypasses rate limit completely
    const adminEdit = await handleUpdatePlayer(repo, 'p1', { number: 12 }, 'real-key', 'real-key', {
      clientIp: '1.1.1.1',
      limiter,
    })
    expect(adminEdit.status).toBe(200)
    expect(repo.updatePlayer).toHaveBeenLastCalledWith('p1', { number: 12 }, undefined)

    // DELETE remains strictly admin-only
    await expect(
      handleDeletePlayer(repo, 'p1', 'any-key', ''),
    ).rejects.toMatchObject({ statusCode: 503 })
    expect(repo.deletePlayer).not.toHaveBeenCalled()

    const deleted = await handleDeletePlayer(repo, 'p1', 'real-key', 'real-key')
    expect(deleted.status).toBe(200)
    expect(repo.deletePlayer).toHaveBeenCalledWith('p1')
  })

  it('rejects duplicate player in lineup and verifies admin secret endpoint', async () => {
    const repo = makeFakeRepo(2)
    await expect(
      handleUpdateLineup(repo, { slots: { ...createEmptyLineup(), GK: 'p1', CM: 'p1' } }),
    ).rejects.toMatchObject({ statusCode: 422 })

    const okLineup = await handleUpdateLineup(repo, { slots: { ...createEmptyLineup(), CM: 'p1' } })
    expect(okLineup.status).toBe(200)

    await expect(handleVerifyAdmin({ key: 'bad' }, 'good')).rejects.toMatchObject({ statusCode: 401 })
    const valid = await handleVerifyAdmin({ key: 'good' }, 'good')
    expect(valid.body).toEqual({ valid: true })
  })
})
