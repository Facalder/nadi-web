import { sendChatMessage } from '@/server/modules/chat/chat.service'
import type { ChatServiceDeps } from '@/server/modules/chat/chat.types'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import { createStore, testBindings } from './store-fixture'

type Store = Awaited<ReturnType<typeof createStore>>

export async function loadActor(store: Store): Promise<AuthActor> {
  const me = await store.owner<{
    user: { id: string; email: string; name: string; role: 'user' | 'super_admin' }
    activeWorkspace: { workspaceId: string }
  }>('GET', '/auth/me')
  return {
    userId: me.data.user.id,
    email: me.data.user.email,
    name: me.data.user.name,
    emailVerified: true,
    role: me.data.user.role,
    mustChangePassword: false,
    provisionedBy: null,
    sessionId: 'test-session',
    sessionToken: 'test-token',
    sessionExpiresAt: new Date(Date.now() + 60_000).toISOString(),
    activeWorkspaceId: me.data.activeWorkspace.workspaceId,
    workspace: me.data.activeWorkspace as never
  }
}

export function scriptedModel(outputs: unknown[], prompts: string[] = []): ChatServiceDeps {
  let turn = 0
  return {
    searchWeb: async () => [],
    generateLlm: async (input) => {
      prompts.push(input.prompt)
      const output = outputs[Math.min(turn, outputs.length - 1)]
      turn += 1
      return {
        modelId: 'test-model',
        usage: { inputTokens: 1, outputTokens: 1, totalTokens: 2 },
        text: typeof output === 'string' ? output : JSON.stringify(output)
      }
    }
  }
}

export async function chat(
  actor: AuthActor,
  message: string,
  deps: ChatServiceDeps,
  threadId?: string
) {
  return sendChatMessage(actor, { message, threadId }, testBindings, deps)
}

export async function addProduct(store: Store, sku: string, name: string, stockQty = 20) {
  const res = await store.owner<{ id: string }>('POST', '/catalog/products', {
    sku,
    name,
    category: 'Minuman',
    itemType: 'finished_good',
    unit: 'pcs',
    sellPriceIdr: 20000,
    costPriceIdr: 8000,
    stockQty,
    minStockThreshold: 5,
    requiresKitchen: false
  })
  return res.data.id
}

export { createStore }
