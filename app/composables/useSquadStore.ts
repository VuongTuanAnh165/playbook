import { computed } from 'vue'
import { useState } from '#imports'
import {
  createEmptyLineup,
  createEmptyReserves,
  type AiBioRequest,
  type AiBioResponse,
  type CreatePlayerInput,
  type LineupReserves,
  type LineupSlots,
  type Player,
  type SquadMeta,
  type SquadSnapshot,
  type UpdatePlayerInput,
} from '#shared/types/playbook'
import { pickNewerSnapshot } from '~/utils/playerDisplay'
import { readLocalSquadCache, syncSquadWithMeta, writeLocalSquadCache } from '~/utils/squadCache'

const ADMIN_KEY_SESSION_STORAGE = 'playbook_admin_key'

function extractErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === 'object') {
    const e = err as { data?: { data?: { message?: string }; message?: string }; message?: string }
    return e.data?.data?.message || e.data?.message || e.message || fallback
  }
  return fallback
}

export function useSquadStore() {
  const squad = useState<SquadSnapshot>('playbook-squad', () => ({
    version: 0,
    updatedAt: '',
    lineup: createEmptyLineup(),
    reserves: createEmptyReserves(),
    players: [],
  }))
  const loading = useState<boolean>('playbook-loading', () => false)
  const syncing = useState<boolean>('playbook-syncing', () => false)
  const error = useState<string | null>('playbook-error', () => null)
  const adminKey = useState<string>('playbook-admin-key', () => '')

  const adminUnlocked = computed(() => Boolean(adminKey.value))

  function persistClientCache(next: SquadSnapshot): void {
    squad.value = next
    if (import.meta.client) {
      writeLocalSquadCache(window.localStorage, next)
    }
  }

  function restoreAdminFromSession(): void {
    if (!import.meta.client) return
    const saved = window.sessionStorage.getItem(ADMIN_KEY_SESSION_STORAGE)
    if (saved) adminKey.value = saved
  }

  async function initSquad(): Promise<void> {
    restoreAdminFromSession()
    if (import.meta.client) {
      const local = readLocalSquadCache(window.localStorage)
      const best = pickNewerSnapshot(squad.value.version > 0 ? squad.value : null, local)
      if (best) squad.value = best
    }

    if (squad.value.version === 0) {
      loading.value = true
      try {
        const fresh = await $fetch<SquadSnapshot>('/api/squad')
        const best = pickNewerSnapshot(squad.value.version > 0 ? squad.value : null, fresh)
        if (best) persistClientCache(best)
        error.value = null
      } catch (err) {
        error.value = extractErrorMessage(err, 'Không tải được dữ liệu đội bóng.')
      } finally {
        loading.value = false
      }
    }
  }

  async function syncWithMeta(): Promise<void> {
    if (!import.meta.client || syncing.value) return
    syncing.value = true
    try {
      const updated = await syncSquadWithMeta(
        squad.value.version > 0 ? squad.value : null,
        {
          fetchMeta: () => $fetch<SquadMeta>('/api/meta'),
          fetchSquadByVersion: (v) => $fetch<SquadSnapshot>(`/api/squad?v=${v}`),
        },
      )
      if (updated) {
        persistClientCache(updated)
      }
      error.value = null
    } catch {
      // Keep current cached view if background sync temporarily fails
    } finally {
      syncing.value = false
    }
  }

  function authHeaders(): Record<string, string> | undefined {
    return adminKey.value ? { 'x-admin-key': adminKey.value } : undefined
  }

  async function addPlayer(input: CreatePlayerInput): Promise<Player> {
    const res = await $fetch<{ player: Player; squad: SquadSnapshot }>('/api/players', {
      method: 'POST',
      headers: authHeaders(),
      body: input,
    })
    persistClientCache(res.squad)
    return res.player
  }

  async function saveLineup(
    slots: LineupSlots,
    reserves: LineupReserves = createEmptyReserves(),
  ): Promise<SquadSnapshot> {
    const next = await $fetch<SquadSnapshot>('/api/lineup', {
      method: 'PUT',
      headers: authHeaders(),
      body: { slots, reserves },
    })
    persistClientCache(next)
    return next
  }

  async function unlockAdmin(key: string): Promise<void> {
    await $fetch<{ valid: true }>('/api/admin/verify', {
      method: 'POST',
      body: { key },
    })
    adminKey.value = key.trim()
    if (import.meta.client) {
      window.sessionStorage.setItem(ADMIN_KEY_SESSION_STORAGE, adminKey.value)
    }
  }

  function lockAdmin(): void {
    adminKey.value = ''
    if (import.meta.client) {
      window.sessionStorage.removeItem(ADMIN_KEY_SESSION_STORAGE)
    }
  }

  async function updatePlayer(id: string, patch: UpdatePlayerInput): Promise<Player> {
    const res = await $fetch<{ player: Player; squad: SquadSnapshot }>(`/api/players/${id}`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: patch,
    })
    persistClientCache(res.squad)
    return res.player
  }

  async function deletePlayer(id: string): Promise<void> {
    const next = await $fetch<SquadSnapshot>(`/api/players/${id}`, {
      method: 'DELETE',
      headers: { 'x-admin-key': adminKey.value },
    })
    persistClientCache(next)
  }

  async function suggestPlayerBio(input: AiBioRequest): Promise<AiBioResponse> {
    return $fetch<AiBioResponse>('/api/ai/player-bio', {
      method: 'POST',
      headers: authHeaders(),
      body: input,
    })
  }

  return {
    squad,
    loading,
    syncing,
    error,
    adminUnlocked,
    initSquad,
    syncWithMeta,
    addPlayer,
    saveLineup,
    unlockAdmin,
    lockAdmin,
    updatePlayer,
    deletePlayer,
    suggestPlayerBio,
    extractErrorMessage,
  }
}
