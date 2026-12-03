import { defineEventHandler, getQuery } from 'h3'
import { useRuntimeConfig } from '#imports'
import { applyHandlerResult, getSharedSquadRepo, handleGetSquad } from '../utils/squadHandlers'

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event)
  const repo = getSharedSquadRepo(config)
  const query = getQuery(event)
  const v = typeof query.v === 'string' ? query.v : undefined
  const result = await handleGetSquad(repo, v)
  return applyHandlerResult(event, result)
})
