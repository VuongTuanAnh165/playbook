import { defineEventHandler } from 'h3'
import { useRuntimeConfig } from '#imports'
import { applyHandlerResult, getSharedSquadRepo, handleGetMeta } from '../utils/squadHandlers'

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event)
  const repo = getSharedSquadRepo(config)
  const result = await handleGetMeta(repo)
  return applyHandlerResult(event, result)
})
