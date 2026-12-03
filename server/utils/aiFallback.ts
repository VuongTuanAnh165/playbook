import { createHash } from 'node:crypto'
import type { Firestore } from 'firebase-admin/firestore'
import {
  AiBioOutputTextSchema,
  type AiBioRequest,
  type AiBioResponse,
} from '#shared/types/playbook'
import { throwApiError } from './httpError'

export const PLAYBOOK_AI_CACHE_COLLECTION = 'playbook_ai_cache'
const AI_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000

export type AiProviderName = 'gemini' | 'groq' | 'openrouter'

export interface AiCacheEntry {
  bio: string
  provider: AiProviderName
  createdAt: string
  expiresAt: number
}

export interface AiCacheStore {
  get: (key: string) => Promise<AiCacheEntry | null>
  set: (key: string, entry: AiCacheEntry) => Promise<void>
}

export interface AiProviderConfig {
  geminiApiKey: string
  geminiModel: string
  groqApiKey: string
  openrouterApiKey: string
}

export interface AiFallbackDeps {
  cache: AiCacheStore
  config: AiProviderConfig
  fetchFn?: typeof fetch
}

export function sanitizePromptInput(text: string): string {
  const cleaned = Array.from(text, (ch) => {
    const code = ch.charCodeAt(0)
    return code < 32 || code === 127 ? ' ' : ch
  }).join('')
  return cleaned.replace(/\s{2,}/g, ' ').trim()
}

export function buildAiCacheKey(input: AiBioRequest): string {
  const canonical = JSON.stringify({
    name: sanitizePromptInput(input.name).toLowerCase(),
    nickname: sanitizePromptInput(input.nickname ?? '').toLowerCase(),
    preferredPosition: input.preferredPosition,
    dominantFoot: input.dominantFoot ?? 'right',
    strengths: [...(input.strengths ?? [])].sort(),
  })
  return createHash('sha256').update(canonical, 'utf8').digest('hex').slice(0, 32)
}

function buildVietnamesePrompt(input: AiBioRequest): string {
  const name = sanitizePromptInput(input.name)
  const nickname = sanitizePromptInput(input.nickname ?? '')
  const footMap = { right: 'chân phải', left: 'chân trái', both: 'hai chân' } as const
  const footLabel = footMap[input.dominantFoot ?? 'right']
  const strengths = input.strengths?.length ? input.strengths.join(', ') : 'tinh thần đồng đội cao'

  return [
    'Viết đúng 1 đến 2 câu tiếng Việt ngắn gọn (tối đa 240 ký tự), thân thiện, dễ hiểu cho đội bóng đá nữ 7 người (sơ đồ 2-1-2-1).',
    'Chỉ trả về văn bản thuần, không markdown, không dấu ngoặc kép, không giải thích thêm.',
    `Cầu thủ: ${name}${nickname ? ` (${nickname})` : ''}`,
    `Vị trí sở trường: ${input.preferredPosition}`,
    `Chân thuận: ${footLabel}`,
    `Điểm mạnh: ${strengths}`,
  ].join('\n')
}

function cleanAiOutput(raw: string): string | null {
  const stripped = raw
    .replace(/^```[a-z]*\s*/i, '')
    .replace(/```$/i, '')
    .trim()
    .replace(/^["'“”]+|["'“”]+$/g, '')
    .trim()

  const parsed = AiBioOutputTextSchema.safeParse(stripped)
  return parsed.success ? parsed.data : null
}

async function callOpenAiCompatible(
  fetchFn: typeof fetch,
  url: string,
  apiKey: string,
  model: string,
  prompt: string,
  timeoutMs: number,
  extraHeaders?: Record<string, string>,
): Promise<string | null> {
  const response = await fetchFn(url, {
    method: 'POST',
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
      ...extraHeaders,
    },
    body: JSON.stringify({
      model,
      temperature: 0.7,
      max_tokens: 400,
      messages: [
        { role: 'system', content: 'Bạn là trợ lý chiến thuật bóng đá nữ 7 người thân thiện.' },
        { role: 'user', content: prompt },
      ],
    }),
  })
  if (!response.ok) return null
  const json = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>
  }
  const text = json?.choices?.[0]?.message?.content
  return typeof text === 'string' ? cleanAiOutput(text) : null
}

async function callGemini(
  fetchFn: typeof fetch,
  apiKey: string,
  model: string,
  prompt: string,
  timeoutMs: number,
): Promise<string | null> {
  const targetModel = encodeURIComponent(model || 'gemini-2.5-flash')
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${targetModel}:generateContent?key=${encodeURIComponent(apiKey)}`
  const response = await fetchFn(url, {
    method: 'POST',
    signal: AbortSignal.timeout(timeoutMs),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.7, maxOutputTokens: 400 },
    }),
  })
  if (!response.ok) return null
  const json = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
  }
  const text = json?.candidates?.[0]?.content?.parts?.[0]?.text
  return typeof text === 'string' ? cleanAiOutput(text) : null
}

export function createFirestoreAiCacheStore(db: Firestore): AiCacheStore {
  const col = db.collection(PLAYBOOK_AI_CACHE_COLLECTION)
  return {
    async get(key) {
      try {
        const snap = await col.doc(key).get()
        return snap.exists ? (snap.data() as AiCacheEntry) : null
      } catch {
        return null
      }
    },
    async set(key, entry) {
      try {
        await col.doc(key).set(entry)
      } catch {
        // Non-blocking cache write failure
      }
    },
  }
}

export async function generatePlayerBio(
  input: AiBioRequest,
  deps: AiFallbackDeps,
): Promise<AiBioResponse> {
  const cacheKey = buildAiCacheKey(input)
  const cached = await deps.cache.get(cacheKey)
  if (cached && cached.expiresAt > Date.now()) {
    return {
      bio: cached.bio,
      provider: cached.provider,
      cached: true,
    }
  }

  const fetchFn = deps.fetchFn ?? fetch
  const prompt = buildVietnamesePrompt(input)

  const configuredGemini = deps.config.geminiModel.trim()
  const geminiKey = deps.config.geminiApiKey.trim()
  const groqKey = deps.config.groqApiKey.trim()
  const openrouterKey = deps.config.openrouterApiKey.trim()

  const providers: Array<{
    name: AiProviderName
    label: string
    enabled: boolean
    run: () => Promise<string | null>
  }> = [
    ...(configuredGemini && configuredGemini !== 'gemini-3.5-flash-lite'
      ? [
          {
            name: 'gemini' as const,
            label: `gemini:${configuredGemini}`,
            enabled: Boolean(geminiKey),
            run: () => callGemini(fetchFn, geminiKey, configuredGemini, prompt, 2000),
          },
        ]
      : []),
    {
      name: 'gemini',
      label: 'gemini:gemini-3.5-flash-lite',
      enabled: Boolean(geminiKey),
      run: () => callGemini(fetchFn, geminiKey, 'gemini-3.5-flash-lite', prompt, 2500),
    },
    {
      name: 'groq',
      label: 'groq:openai/gpt-oss-120b',
      enabled: Boolean(groqKey),
      run: () =>
        callOpenAiCompatible(
          fetchFn,
          'https://api.groq.com/openai/v1/chat/completions',
          groqKey,
          'openai/gpt-oss-120b',
          prompt,
          2200,
        ),
    },
    {
      name: 'openrouter',
      label: 'openrouter:google/gemini-2.5-flash-lite',
      enabled: Boolean(openrouterKey),
      run: () =>
        callOpenAiCompatible(
          fetchFn,
          'https://openrouter.ai/api/v1/chat/completions',
          openrouterKey,
          'google/gemini-2.5-flash-lite',
          prompt,
          2500,
          { 'X-Title': 'Playbook 7v7' },
        ),
    },
  ]

  for (const provider of providers) {
    if (!provider.enabled) continue
    try {
      const bio = await provider.run()
      if (bio) {
        const now = Date.now()
        await deps.cache.set(cacheKey, {
          bio,
          provider: provider.name,
          createdAt: new Date(now).toISOString(),
          expiresAt: now + AI_CACHE_TTL_MS,
        })
        return { bio, provider: provider.name, cached: false }
      }
      console.warn(`[aiFallback] ${provider.label} returned empty/invalid output`)
    } catch (err) {
      const reason = err instanceof Error ? err.name : 'unknown'
      console.warn(`[aiFallback] ${provider.label} failed (${reason})`)
    }
  }

  throwApiError(
    503,
    'AI_UNAVAILABLE',
    'AI đang quá tải hoặc chưa sẵn sàng, bạn có thể tự nhập mô tả ngắn và lưu cầu thủ bình thường.',
  )
}
