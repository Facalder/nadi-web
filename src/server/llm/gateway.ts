import 'server-only'
import { createGateway, generateText } from 'ai'
import { ServiceUnavailableError } from '@/server/api/errors'
import { getServerEnv } from '@/server/env'
import { LlmPool } from './pool'
import type { LlmGenerateTextInput, LlmGenerateTextOutput } from './types'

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

export async function generateLlmText(
  input: LlmGenerateTextInput,
  envOverrides?: Record<string, unknown>
): Promise<LlmGenerateTextOutput> {
  const env = getServerEnv(envOverrides)
  if (!env.AI_GATEWAY_API_KEY) {
    throw new ServiceUnavailableError('AI_GATEWAY_API_KEY belum dikonfigurasi')
  }

  const pool = getLlmPool()
  const modelId = input.modelId ?? env.AI_MODEL_ID
  const gatewayClient = createGateway({
    apiKey: env.AI_GATEWAY_API_KEY,
    baseURL: env.AI_GATEWAY_BASE_URL
  })

  try {
    return await pool.run(async () => {
      const result = await generateText({
        model: gatewayClient(modelId),
        prompt: input.prompt,
        system: input.system,
        temperature: input.temperature ?? env.AI_TEMPERATURE,
        topP: input.topP ?? env.AI_TOP_P,
        abortSignal: AbortSignal.timeout(env.AI_TIMEOUT_MS)
      })

      return {
        text: result.text,
        modelId,
        usage: {
          inputTokens: result.usage.inputTokens ?? 0,
          outputTokens: result.usage.outputTokens ?? 0,
          totalTokens: result.usage.totalTokens ?? 0
        }
      }
    })
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message === 'LLM_COOLDOWN_ACTIVE' || error.message === 'LLM_CONCURRENCY_EXCEEDED')
    ) {
      throw new ServiceUnavailableError('Layanan AI sedang sibuk, coba beberapa saat lagi')
    }
    if (error instanceof Error && error.message.includes('429')) {
      pool.markRateLimited()
    }
    throw error
  }
}
