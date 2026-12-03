import { defineEventHandler, readBody } from 'h3'
import { useRuntimeConfig } from '#imports'
import { applyHandlerResult, handleVerifyAdmin } from '../../utils/squadHandlers'

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event)
  const body = await readBody(event)
  const result = await handleVerifyAdmin(body, config.adminSecretKey)
  return applyHandlerResult(event, result)
})
