import 'server-only'
import type { LlmPoolSnapshot } from './types'

export class LlmPool {
  private activeCount = 0
  private cooldownUntilMs = 0
  private readonly maxConcurrency: number
  private readonly cooldownMs: number

  constructor(options: { maxConcurrency: number; cooldownSeconds: number }) {
    this.maxConcurrency = options.maxConcurrency
    this.cooldownMs = options.cooldownSeconds * 1000
  }

  getSnapshot(nowMs = Date.now()): LlmPoolSnapshot {
    return {
      activeRequests: this.activeCount,
      maxConcurrency: this.maxConcurrency,
      cooldownUntilMs: this.cooldownUntilMs > nowMs ? this.cooldownUntilMs : null
    }
  }

  isCoolingDown(nowMs = Date.now()): boolean {
    return this.cooldownUntilMs > nowMs
  }

  markRateLimited(nowMs = Date.now()): void {
    this.cooldownUntilMs = Math.max(this.cooldownUntilMs, nowMs + this.cooldownMs)
  }

  async run<T>(task: () => Promise<T>): Promise<T> {
    if (this.isCoolingDown()) {
      throw new Error('LLM_COOLDOWN_ACTIVE')
    }
    if (this.activeCount >= this.maxConcurrency) {
      throw new Error('LLM_CONCURRENCY_EXCEEDED')
    }
    this.activeCount += 1
    try {
      return await task()
    } finally {
      this.activeCount -= 1
    }
  }
}
