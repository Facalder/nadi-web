import 'server-only'

export type LlmImageInput = {
  dataUrl: string
  mimeType: string
}

export type LlmGenerateTextInput = {
  prompt: string
  system?: string
  modelId?: string
  temperature?: number
  topP?: number
  maxOutputTokens?: number
  enableWebSearch?: boolean
  images?: LlmImageInput[]
}

export type LlmWebSearchResult = {
  title: string
  url: string
  snippet: string
}

export type LlmGenerateTextOutput = {
  text: string
  modelId: string
  usedWebSearch?: boolean
  finishReason?: string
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
