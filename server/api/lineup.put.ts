import { defineEventHandler, getHeader, readBody } from 'h3'
import { useRuntimeConfig } from '#imports'
import { getClientIp } from '../utils/rateLimiter'
import { applyHandlerResult, getSharedSquadRepo, handleUpdateLineup } from '../utils/squadHandlers'

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event)
  const repo = getSharedSquadRepo(config)
  const body = await readBody(event)
  const result = await handleUpdateLineup(repo, body, {
    adminHeader: getHeader(event, 'x-admin-key'),
    expectedAdminSecret: config.adminSecretKey,
    clientIp: getClientIp(event),
  })
  return applyHandlerResult(event, result)
})
