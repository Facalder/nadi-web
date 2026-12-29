import 'server-only'
import { createOpenAICompatible } from '@ai-sdk/openai-compatible'
import { generateText } from 'ai'
import { ServiceUnavailableError } from '@/server/api/errors'
import { getServerEnv } from '@/server/env'
import { getLogger } from '@/server/logging/logger'
import { LlmPool } from './pool'
import type { LlmGenerateTextInput, LlmGenerateTextOutput } from './types'

const FALLBACK_STATUS_CODES = new Set([404, 408, 429, 500, 502, 503, 504])
const ONLINE_FALLBACK_STATUS_CODES = new Set([400, 402, 404, 408, 429, 500, 502, 503, 504])

let poolSingleton: LlmPool | null = null

export function getLlmPool(): LlmPool {
  if (poolSingleton) {
    return poolSingleton
  }
  const env = getServerEnv()
  poolSingleton = new LlmPool({
    maxConcurrency: env.LLM_MAX_CONCURRENCY,
    cooldownSeconds: env.LLM_RATE_LIMIT_COOLDOWN_SECONDS
  })
  return poolSingleton
}

export function resolveCandidateModels(
  primaryModelId: string,
  fallbackCsv: string,
  enableWebSearch = false
): string[] {
  const seen = new Set<string>()
  const baseModels: string[] = []
  for (const raw of [primaryModelId, ...fallbackCsv.split(',')]) {
    const id = raw.trim()
    if (!id || seen.has(id)) continue
    seen.add(id)
    baseModels.push(id)
  }
  if (!enableWebSearch) {
    return baseModels
  }
  const result: string[] = []
  const emitted = new Set<string>()
  for (const id of baseModels) {
    const onlineId = id.endsWith(':online') ? id : `${id}:online`
    if (!emitted.has(onlineId)) {
      emitted.add(onlineId)
      result.push(onlineId)
    }
    if (!emitted.has(id)) {
      emitted.add(id)
      result.push(id)
    }
  }
  return result
}

export function extractHttpStatusCode(error: unknown): number | null {
  if (!error || typeof error !== 'object') return null
  const record = error as { statusCode?: unknown; lastError?: unknown; message?: unknown }
  if (typeof record.statusCode === 'number') return record.statusCode
  if (record.lastError) {
    const nested = extractHttpStatusCode(record.lastError)
    if (nested !== null) return nested
  }
  if (typeof record.message === 'string' && record.message.includes('429')) return 429
  return null
}

export function isFallbackEligibleError(error: unknown, isOnlineVariant = false): boolean {
  const statusCode = extractHttpStatusCode(error)
  if (statusCode !== null) {
    return isOnlineVariant
      ? ONLINE_FALLBACK_STATUS_CODES.has(statusCode)
      : FALLBACK_STATUS_CODES.has(statusCode)
  }
  if (error instanceof Error) {
    return (
      error.name === 'AbortError' || error.name === 'TimeoutError' || error.name === 'AI_RetryError'
    )
  }
  return false
}

async function invokeModelText(params: {
  model: Parameters<typeof generateText>[0]['model']
  modelId: string
  input: LlmGenerateTextInput
  temperature: number
  topP: number
  maxRetries: number
  timeoutMs: number
  allowImages: boolean
}): Promise<LlmGenerateTextOutput> {
  const { model, modelId, input } = params
  const hasImages = params.allowImages && Boolean(input.images && input.images.length > 0)
  const callBase = {
    model,
    system: input.system,
    temperature: input.temperature ?? params.temperature,
    topP: input.topP ?? params.topP,
    maxOutputTokens: input.maxOutputTokens ?? 1024,
    maxRetries: params.maxRetries,
    abortSignal: AbortSignal.timeout(params.timeoutMs)
  }
  const result = hasImages
    ? await generateText({
        ...callBase,
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: input.prompt },
              ...input.images!.map((img) => ({ type: 'image' as const, image: img.dataUrl }))
            ]
          }
        ]
      })
    : await generateText({ ...callBase, prompt: input.prompt })

  return {
    text: result.text,
    modelId,
    finishReason: result.finishReason,
    usedWebSearch: modelId.endsWith(':online'),
    usage: {
      inputTokens: result.usage.inputTokens ?? 0,
      outputTokens: result.usage.outputTokens ?? 0,
      totalTokens: result.usage.totalTokens ?? 0
    }
  }
}

export async function generateLlmText(
  input: LlmGenerateTextInput,
  envOverrides?: Record<string, unknown>
): Promise<LlmGenerateTextOutput> {
  const env = getServerEnv(envOverrides)
  if (!env.OPENROUTER_API_KEY.trim()) {
    throw new ServiceUnavailableError('OPENROUTER_API_KEY belum dikonfigurasi')
  }

  const pool = getLlmPool()
  const useOnlineSearch = Boolean(input.enableWebSearch && env.AI_WEB_SEARCH_ENABLED)
  const candidates = resolveCandidateModels(
    input.modelId ?? env.AI_MODEL_ID,
    env.AI_FALLBACK_MODEL_IDS,
    useOnlineSearch
  )
  const perModelTimeoutMs =
    candidates.length > 1
      ? Math.max(4000, Math.floor(env.AI_TIMEOUT_MS / candidates.length))
      : env.AI_TIMEOUT_MS
  const maxRetries = candidates.length > 1 ? 0 : 1
  const openrouter = createOpenAICompatible({
    name: 'openrouter',
    apiKey: env.OPENROUTER_API_KEY,
    baseURL: env.OPENROUTER_BASE_URL,
    headers: {
      ...(env.BETTER_AUTH_URL ? { 'HTTP-Referer': env.BETTER_AUTH_URL } : {}),
      'X-Title': env.APP_NAME
    }
  })

  try {
    return await pool.run(async () => {
      let lastError: unknown
      for (let i = 0; i < candidates.length; i += 1) {
        const modelId = candidates[i]!
        const isOnlineVariant = modelId.endsWith(':online')
        const callArgs = {
          model: openrouter.chatModel(modelId),
          modelId,
          input,
          temperature: env.AI_TEMPERATURE,
          topP: env.AI_TOP_P,
          maxRetries,
          timeoutMs: perModelTimeoutMs
        }
        try {
          return await invokeModelText({ ...callArgs, allowImages: true })
        } catch (error) {
          lastError = error
          const statusCode = extractHttpStatusCode(error)
          const visionUnsupported =
            Boolean(input.images && input.images.length > 0) &&
            (statusCode === 400 || statusCode === 422)
          if (visionUnsupported) {
            try {
              return await invokeModelText({ ...callArgs, maxRetries: 0, allowImages: false })
            } catch (retryError) {
              lastError = retryError
            }
          }
          const nextModelId = candidates[i + 1]
          if (nextModelId && isFallbackEligibleError(lastError, isOnlineVariant)) {
            getLogger().warn(
              { modelId, statusCode: extractHttpStatusCode(lastError), nextModelId },
              'Model LLM gagal, mencoba model cadangan'
            )
            continue
          }
          throw lastError
        }
      }
      throw lastError
    })
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message === 'LLM_COOLDOWN_ACTIVE' || error.message === 'LLM_CONCURRENCY_EXCEEDED')
    ) {
      throw new ServiceUnavailableError('Layanan AI sedang sibuk, coba beberapa saat lagi')
    }
    if (extractHttpStatusCode(error) === 429) {
      pool.markRateLimited()
    }
    throw error
  }
}
