import { defineEventHandler, getHeader, readBody, setResponseHeaders } from 'h3'
import { useRuntimeConfig } from '#imports'
import { AiBioRequestSchema } from '#shared/types/playbook'
import { createFirestoreAiCacheStore, generatePlayerBio } from '../../utils/aiFallback'
import { getFirestoreDb } from '../../utils/firebaseAdmin'
import { throwApiError } from '../../utils/httpError'
import { getClientIp, getSharedAiWriteLimiter, resolveIsAdmin } from '../../utils/rateLimiter'

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event)
  const isAdmin = resolveIsAdmin(getHeader(event, 'x-admin-key'), config.adminSecretKey)
  if (!isAdmin) {
    getSharedAiWriteLimiter().consume(getClientIp(event), 'gợi ý AI')
  }

  const rawBody = await readBody(event)
  const parsed = AiBioRequestSchema.safeParse(rawBody)
  if (!parsed.success) {
    throwApiError(422, 'VALIDATION_ERROR', 'Thông tin gợi ý AI chưa hợp lệ.', parsed.error.flatten())
  }

  const db = getFirestoreDb(config)
  const cache = createFirestoreAiCacheStore(db)

  const result = await generatePlayerBio(parsed.data, {
    cache,
    config: {
      geminiApiKey: config.geminiApiKey,
      geminiModel: config.geminiModel,
      groqApiKey: config.groqApiKey,
      openrouterApiKey: config.openrouterApiKey,
    },
  })

  setResponseHeaders(event, { 'Cache-Control': 'no-store' })
  return result
})
