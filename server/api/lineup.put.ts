import { defineEventHandler, readBody } from 'h3'
import { useRuntimeConfig } from '#imports'
import { applyHandlerResult, getSharedSquadRepo, handleUpdateLineup } from '../utils/squadHandlers'

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event)
  const repo = getSharedSquadRepo(config)
  const body = await readBody(event)
  const result = await handleUpdateLineup(repo, body)
  return applyHandlerResult(event, result)
})
