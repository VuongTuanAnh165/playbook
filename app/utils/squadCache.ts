import type { SquadMeta, SquadSnapshot } from '#shared/types/playbook'

export const SQUAD_CACHE_KEY = 'playbook_squad_cache_v1'

export interface StorageLike {
  getItem: (key: string) => string | null
  setItem: (key: string, value: string) => void
}

export function readLocalSquadCache(storage: StorageLike): SquadSnapshot | null {
  try {
    const raw = storage.getItem(SQUAD_CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<SquadSnapshot>
    if (
      typeof parsed?.version !== 'number'
      || !parsed.lineup
      || !Array.isArray(parsed.players)
    ) {
      return null
    }
    return parsed as SquadSnapshot
  } catch {
    return null
  }
}

export function writeLocalSquadCache(storage: StorageLike, snapshot: SquadSnapshot): void {
  try {
    storage.setItem(SQUAD_CACHE_KEY, JSON.stringify(snapshot))
  } catch {
    // Ignore quota exceeded / private browsing storage restrictions
  }
}

export async function syncSquadWithMeta(
  current: SquadSnapshot | null,
  deps: {
    fetchMeta: () => Promise<SquadMeta>
    fetchSquadByVersion: (version: number) => Promise<SquadSnapshot>
  },
): Promise<SquadSnapshot | null> {
  const meta = await deps.fetchMeta()
  if (current && meta.version <= current.version) {
    return null
  }
  return deps.fetchSquadByVersion(meta.version)
}
