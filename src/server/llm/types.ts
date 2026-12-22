import 'server-only'

export type LlmGenerateTextInput = {
  prompt: string
  system?: string
  modelId?: string
  temperature?: number
  topP?: number
}

export type LlmGenerateTextOutput = {
  text: string
  modelId: string
  usage: {
    inputTokens: number
    outputTokens: number
    totalTokens: number
  }
}

export type LlmPoolSnapshot = {
  activeRequests: number
  maxConcurrency: number
  cooldownUntilMs: number | null
}
