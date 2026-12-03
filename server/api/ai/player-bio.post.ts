import { defineEventHandler, readBody, setResponseHeaders } from 'h3'
import { useRuntimeConfig } from '#imports'
import { AiBioRequestSchema } from '#shared/types/playbook'
import { createFirestoreAiCacheStore, generatePlayerBio } from '../../utils/aiFallback'
import { getFirestoreDb } from '../../utils/firebaseAdmin'
import { throwApiError } from '../../utils/httpError'

const MAX_REQUESTS_PER_MINUTE = 20
let windowStartMs = Date.now()
let windowCount = 0

function checkWarmQuota(): void {
  const now = Date.now()
  if (now - windowStartMs >= 60_000) {
    windowStartMs = now
    windowCount = 0
  }
  windowCount++
  if (windowCount > MAX_REQUESTS_PER_MINUTE) {
    throwApiError(429, 'AI_RATE_LIMITED', 'Đang có nhiều lượt gợi ý AI, vui lòng thử lại sau ít phút.')
  }
}

export default defineEventHandler(async (event) => {
  checkWarmQuota()
  const rawBody = await readBody(event)
  const parsed = AiBioRequestSchema.safeParse(rawBody)
  if (!parsed.success) {
    throwApiError(422, 'VALIDATION_ERROR', 'Thông tin gợi ý AI chưa hợp lệ.', parsed.error.flatten())
  }

  const config = useRuntimeConfig(event)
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
