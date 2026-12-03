import { defineEventHandler, getHeader, getRouterParam, readBody } from 'h3'
import { useRuntimeConfig } from '#imports'
import { getClientIp } from '../../utils/rateLimiter'
import { applyHandlerResult, getSharedSquadRepo, handleUpdatePlayer } from '../../utils/squadHandlers'

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event)
  const repo = getSharedSquadRepo(config)
  const id = getRouterParam(event, 'id')
  const body = await readBody(event)
  const adminHeader = getHeader(event, 'x-admin-key')
  const result = await handleUpdatePlayer(repo, id, body, adminHeader, config.adminSecretKey, {
    clientIp: getClientIp(event),
  })
  return applyHandlerResult(event, result)
})
