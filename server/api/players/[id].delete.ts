import { defineEventHandler, getHeader, getRouterParam } from 'h3'
import { useRuntimeConfig } from '#imports'
import { applyHandlerResult, getSharedSquadRepo, handleDeletePlayer } from '../../utils/squadHandlers'

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event)
  const repo = getSharedSquadRepo(config)
  const id = getRouterParam(event, 'id')
  const adminHeader = getHeader(event, 'x-admin-key')
  const result = await handleDeletePlayer(repo, id, adminHeader, config.adminSecretKey)
  return applyHandlerResult(event, result)
})
