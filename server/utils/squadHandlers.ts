import type { H3Event } from 'h3'
import { setResponseHeaders, setResponseStatus } from 'h3'
import type { ZodType } from 'zod'
import {
  AdminVerifySchema,
  CreatePlayerSchema,
  LineupUpdateSchema,
  UpdatePlayerSchema,
} from '#shared/types/playbook'
import { assertAdminHeader } from './adminAuth'
import { getFirestoreDb, type FirebaseServerConfig } from './firebaseAdmin'
import { throwApiError } from './httpError'
import { getSharedSquadWriteLimiter, resolveIsAdmin, type WriteLimiter } from './rateLimiter'
import { createFirestoreSquadStore, createSquadRepo, type SquadRepo } from './squadRepo'

export interface HandlerResult<T> {
  status: number
  headers: Record<string, string>
  body: T
}

let sharedRepo: SquadRepo | null = null

export function getSharedSquadRepo(config: FirebaseServerConfig): SquadRepo {
  if (!sharedRepo) {
    const db = getFirestoreDb(config)
    sharedRepo = createSquadRepo(createFirestoreSquadStore(db))
  }
  return sharedRepo
}

export function applyHandlerResult<T>(event: H3Event, result: HandlerResult<T>): T {
  setResponseStatus(event, result.status)
  if (Object.keys(result.headers).length > 0) {
    setResponseHeaders(event, result.headers)
  }
  return result.body
}

function parseOrThrow<T>(schema: ZodType<T>, raw: unknown, message: string): T {
  const parsed = schema.safeParse(raw)
  if (!parsed.success) {
    throwApiError(422, 'VALIDATION_ERROR', message, parsed.error.flatten())
  }
  return parsed.data
}

export async function handleGetMeta(repo: SquadRepo): Promise<HandlerResult<Awaited<ReturnType<SquadRepo['getMeta']>>>> {
  const meta = await repo.getMeta()
  return {
    status: 200,
    headers: {
      'Cache-Control': 'public, max-age=0, s-maxage=5, stale-while-revalidate=15',
    },
    body: meta,
  }
}

export async function handleGetSquad(
  repo: SquadRepo,
  versionParam: string | undefined,
): Promise<HandlerResult<Awaited<ReturnType<SquadRepo['getSquad']>>>> {
  const hasVersionParam = versionParam !== undefined && versionParam !== ''
  const requestedVersion = hasVersionParam ? Number(versionParam) : undefined
  const minVersion =
    requestedVersion !== undefined && Number.isInteger(requestedVersion) && requestedVersion > 0
      ? requestedVersion
      : undefined

  const squad = await repo.getSquad(minVersion)

  if (hasVersionParam) {
    if (minVersion !== undefined && minVersion === squad.version) {
      return {
        status: 200,
        headers: {
          'Cache-Control': 'public, max-age=60, s-maxage=86400, stale-while-revalidate=3600',
          ETag: `"v${squad.version}"`,
        },
        body: squad,
      }
    }
    return {
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
      },
      body: squad,
    }
  }

  return {
    status: 200,
    headers: {
      'Cache-Control': 'public, max-age=0, s-maxage=5, stale-while-revalidate=15',
    },
    body: squad,
  }
}

export interface WriteAccessContext {
  adminHeader?: string
  expectedAdminSecret?: string
  clientIp?: string
  limiter?: WriteLimiter
}

const PLAYER_EDIT_COOLDOWN_MS = 2 * 60 * 60 * 1000

function enforceWriteAccess(ctx: WriteAccessContext | undefined, label: string): boolean {
  if (!ctx) return true
  if (resolveIsAdmin(ctx.adminHeader, ctx.expectedAdminSecret)) return true
  const limiter = ctx.limiter ?? getSharedSquadWriteLimiter()
  limiter.consume(ctx.clientIp ?? 'unknown', label)
  return false
}

export async function handleCreatePlayer(
  repo: SquadRepo,
  rawBody: unknown,
  access?: WriteAccessContext,
): Promise<HandlerResult<Awaited<ReturnType<SquadRepo['createPlayer']>>>> {
  enforceWriteAccess(access, 'thêm/sửa cầu thủ')
  const input = parseOrThrow(CreatePlayerSchema, rawBody, 'Thông tin cầu thủ chưa hợp lệ.')
  const result = await repo.createPlayer(input)
  return {
    status: 201,
    headers: { 'Cache-Control': 'no-store' },
    body: result,
  }
}

export async function handleUpdatePlayer(
  repo: SquadRepo,
  playerId: string | undefined,
  rawBody: unknown,
  adminHeader: string | undefined,
  expectedAdminSecret: string | undefined,
  access?: Omit<WriteAccessContext, 'adminHeader' | 'expectedAdminSecret'>,
): Promise<HandlerResult<Awaited<ReturnType<SquadRepo['updatePlayer']>>>> {
  const isAdmin = enforceWriteAccess(
    { adminHeader, expectedAdminSecret, clientIp: access?.clientIp, limiter: access?.limiter },
    'thêm/sửa cầu thủ',
  )
  const id = playerId?.trim()
  if (!id) throwApiError(400, 'INVALID_ID', 'Thiếu mã cầu thủ.')

  const patch = parseOrThrow(UpdatePlayerSchema, rawBody, 'Thông tin cập nhật cầu thủ chưa hợp lệ.')
  const result = await repo.updatePlayer(
    id,
    patch,
    isAdmin ? undefined : { publicEditCooldownMs: PLAYER_EDIT_COOLDOWN_MS },
  )
  return {
    status: 200,
    headers: { 'Cache-Control': 'no-store' },
    body: result,
  }
}

export async function handleDeletePlayer(
  repo: SquadRepo,
  playerId: string | undefined,
  adminHeader: string | undefined,
  expectedAdminSecret: string | undefined,
): Promise<HandlerResult<Awaited<ReturnType<SquadRepo['deletePlayer']>>>> {
  assertAdminHeader(adminHeader, expectedAdminSecret)
  const id = playerId?.trim()
  if (!id) throwApiError(400, 'INVALID_ID', 'Thiếu mã cầu thủ.')

  const squad = await repo.deletePlayer(id)
  return {
    status: 200,
    headers: { 'Cache-Control': 'no-store' },
    body: squad,
  }
}

export async function handleUpdateLineup(
  repo: SquadRepo,
  rawBody: unknown,
  access?: WriteAccessContext,
): Promise<HandlerResult<Awaited<ReturnType<SquadRepo['updateLineup']>>>> {
  enforceWriteAccess(access, 'đổi đội hình')
  const parsed = parseOrThrow(LineupUpdateSchema, rawBody, 'Đội hình không hợp lệ.')
  const squad = await repo.updateLineup(parsed.slots, parsed.reserves)
  return {
    status: 200,
    headers: { 'Cache-Control': 'no-store' },
    body: squad,
  }
}

export async function handleVerifyAdmin(
  rawBody: unknown,
  expectedAdminSecret: string | undefined,
): Promise<HandlerResult<{ valid: true }>> {
  const parsed = parseOrThrow(AdminVerifySchema, rawBody, 'Vui lòng nhập mã quản trị.')
  assertAdminHeader(parsed.key, expectedAdminSecret)
  return {
    status: 200,
    headers: { 'Cache-Control': 'no-store' },
    body: { valid: true },
  }
}
