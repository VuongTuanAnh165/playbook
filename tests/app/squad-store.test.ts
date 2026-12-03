import { describe, expect, it, vi } from 'vitest'
import { createEmptyLineup, type SquadSnapshot } from '#shared/types/playbook'
import {
  SQUAD_CACHE_KEY,
  readLocalSquadCache,
  syncSquadWithMeta,
  writeLocalSquadCache,
} from '~/utils/squadCache'

function makeSnapshot(version: number): SquadSnapshot {
  return {
    version,
    updatedAt: `2026-12-03T00:00:0${version}.000Z`,
    lineup: createEmptyLineup(),
    players: [],
  }
}

describe('squadCache', () => {
  it('reads and writes valid SquadSnapshot to storage and ignores corrupted JSON', () => {
    const map = new Map<string, string>()
    const storage = {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => {
        map.set(k, v)
      },
    }

    expect(readLocalSquadCache(storage)).toBeNull()
    const snap = makeSnapshot(3)
    writeLocalSquadCache(storage, snap)
    expect(readLocalSquadCache(storage)).toEqual(snap)

    map.set(SQUAD_CACHE_KEY, '{broken json')
    expect(readLocalSquadCache(storage)).toBeNull()
  })

  it('skips fetching /api/squad when meta version matches current version', async () => {
    const fetchMeta = vi.fn(async () => ({ version: 4, updatedAt: 't4' }))
    const fetchSquadByVersion = vi.fn(async () => makeSnapshot(4))

    const next = await syncSquadWithMeta(makeSnapshot(4), { fetchMeta, fetchSquadByVersion })
    expect(next).toBeNull()
    expect(fetchSquadByVersion).not.toHaveBeenCalled()
  })

  it('fetches /api/squad?v=N when meta version advances', async () => {
    const fetchMeta = vi.fn(async () => ({ version: 6, updatedAt: 't6' }))
    const fetchSquadByVersion = vi.fn(async (v: number) => makeSnapshot(v))

    const next = await syncSquadWithMeta(makeSnapshot(4), { fetchMeta, fetchSquadByVersion })
    expect(fetchSquadByVersion).toHaveBeenCalledWith(6)
    expect(next?.version).toBe(6)
  })
})
