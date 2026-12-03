import { describe, expect, it, vi } from 'vitest'
import type { AiBioRequest } from '#shared/types/playbook'
import {
  buildAiCacheKey,
  generatePlayerBio,
  sanitizePromptInput,
  type AiCacheEntry,
  type AiCacheStore,
  type AiProviderConfig,
} from '#server/utils/aiFallback'

const baseInput: AiBioRequest = {
  name: 'Minh Anh',
  nickname: 'Tí',
  preferredPosition: 'CM',
  dominantFoot: 'right',
  strengths: ['Giữ nhịp', 'Chuyền thoáng'],
}

const fullConfig: AiProviderConfig = {
  geminiApiKey: 'g-key',
  geminiModel: 'gemini-3.1-pro-preview',
  groqApiKey: 'q-key',
  openrouterApiKey: 'o-key',
}

function makeCacheStore(initial?: Record<string, AiCacheEntry>): AiCacheStore & { data: Map<string, AiCacheEntry> } {
  const data = new Map<string, AiCacheEntry>(Object.entries(initial ?? {}))
  return {
    data,
    async get(key) {
      return data.get(key) ?? null
    },
    async set(key, entry) {
      data.set(key, entry)
    },
  }
}

describe('aiFallback', () => {
  it('sanitizes control characters and builds deterministic cache keys', () => {
    expect(sanitizePromptInput('Lan\n\r\tAnh "pro"')).toBe('Lan Anh "pro"')
    const k1 = buildAiCacheKey(baseInput)
    const k2 = buildAiCacheKey({ ...baseInput, strengths: ['Chuyền thoáng', 'Giữ nhịp'] })
    expect(k1).toBe(k2)
  })

  it('returns unexpired cached bio without calling fetch', async () => {
    const key = buildAiCacheKey(baseInput)
    const cache = makeCacheStore({
      [key]: {
        bio: 'Tiền vệ trung tâm giữ nhịp ổn định và chuyền bóng cực thoáng.',
        provider: 'gemini',
        createdAt: '2026-12-03T00:00:00.000Z',
        expiresAt: Date.now() + 60_000,
      },
    })
    const fetchFn = vi.fn()

    const res = await generatePlayerBio(baseInput, { cache, config: fullConfig, fetchFn })
    expect(res).toEqual({
      bio: 'Tiền vệ trung tâm giữ nhịp ổn định và chuyền bóng cực thoáng.',
      provider: 'gemini',
      cached: true,
    })
    expect(fetchFn).not.toHaveBeenCalled()
  })

  it('falls back from Gemini 429 (including flash-lite backup) to Groq active model and caches result', async () => {
    const cache = makeCacheStore()
    const calledUrls: string[] = []
    const fetchFn = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      expect(init?.signal).toBeDefined()
      const target = String(url)
      calledUrls.push(target)
      if (target.includes('generativelanguage.googleapis.com')) {
        return new Response('rate limited', { status: 429 })
      }
      if (target.includes('api.groq.com')) {
        const parsedBody = JSON.parse(String(init?.body)) as { model: string; max_tokens: number }
        expect(parsedBody.model).toBe('openai/gpt-oss-120b')
        expect(parsedBody.max_tokens).toBeGreaterThanOrEqual(350)
        return new Response(
          JSON.stringify({
            choices: [{ message: { content: 'Nhạc trưởng tuyến giữa giữ nhịp và mở bóng rất sáng.' } }],
          }),
          { status: 200 },
        )
      }
      throw new Error('Unexpected call to ' + target)
    })

    const res = await generatePlayerBio(baseInput, {
      cache,
      config: fullConfig,
      fetchFn: fetchFn as unknown as typeof fetch,
    })
    expect(calledUrls.some((u) => u.includes('gemini-3.1-pro-preview'))).toBe(true)
    expect(calledUrls.some((u) => u.includes('gemini-3.5-flash-lite'))).toBe(true)
    expect(res).toEqual({
      bio: 'Nhạc trưởng tuyến giữa giữ nhịp và mở bóng rất sáng.',
      provider: 'groq',
      cached: false,
    })
    expect(cache.data.get(buildAiCacheKey(baseInput))?.provider).toBe('groq')
  })

  it('falls back from overloaded Gemini Pro model to gemini-3.5-flash-lite when available', async () => {
    const cache = makeCacheStore()
    const fetchFn = vi.fn(async (url: string | URL | Request) => {
      const target = String(url)
      if (target.includes('gemini-3.1-pro-preview')) {
        return new Response('quota exceeded', { status: 429 })
      }
      if (target.includes('gemini-3.5-flash-lite')) {
        return new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: 'Cầu thủ giữ nhịp thông minh và chuyền bóng chính xác.' }] } }],
          }),
          { status: 200 },
        )
      }
      throw new Error('Unexpected call to ' + target)
    })

    const res = await generatePlayerBio(baseInput, {
      cache,
      config: fullConfig,
      fetchFn: fetchFn as unknown as typeof fetch,
    })
    expect(res).toEqual({
      bio: 'Cầu thủ giữ nhịp thông minh và chuyền bóng chính xác.',
      provider: 'gemini',
      cached: false,
    })
  })

  it('falls back through Gemini timeout and Groq error/short output to OpenRouter', async () => {
    const cache = makeCacheStore()
    const fetchFn = vi.fn(async (url: string | URL | Request) => {
      const target = String(url)
      if (target.includes('generativelanguage.googleapis.com')) {
        throw new DOMException('Aborted', 'AbortError')
      }
      if (target.includes('api.groq.com')) {
        return new Response(JSON.stringify({ choices: [{ message: { content: 'ok' } }] }), { status: 200 })
      }
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: '"Chị giữ nhịp tốt, luôn tạo khoảng trống cho hai cánh."' } }],
        }),
        { status: 200 },
      )
    })

    const res = await generatePlayerBio(baseInput, {
      cache,
      config: fullConfig,
      fetchFn: fetchFn as unknown as typeof fetch,
    })
    expect(res).toEqual({
      bio: 'Chị giữ nhịp tốt, luôn tạo khoảng trống cho hai cánh.',
      provider: 'openrouter',
      cached: false,
    })
  })

  it('throws 503 AI_UNAVAILABLE when all providers fail or are unconfigured', async () => {
    const cache = makeCacheStore()
    await expect(
      generatePlayerBio(baseInput, {
        cache,
        config: { geminiApiKey: '', geminiModel: '', groqApiKey: '', openrouterApiKey: '' },
        fetchFn: vi.fn() as unknown as typeof fetch,
      }),
    ).rejects.toMatchObject({ statusCode: 503 })
  })
})
