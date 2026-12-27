import 'server-only'
import { and, eq, isNull, lt } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import { aiChatMessages } from '@/server/db/schema'

export const CHAT_STALE_TIMEOUT_MS = 90_000
export const CHAT_STALE_FAILED_TEXT =
  'Asisten butuh waktu terlalu lama dan terhenti. Tekan Coba lagi untuk mengulang.'

export async function failProcessingChatMessage(
  db: AppDatabase,
  workspaceId: string,
  assistantMessageId: string,
  content: string,
  now: Date
): Promise<void> {
  await db
    .update(aiChatMessages)
    .set({ status: 'failed', content, updatedAt: now })
    .where(
      and(
        eq(aiChatMessages.id, assistantMessageId),
        eq(aiChatMessages.workspaceId, workspaceId),
        eq(aiChatMessages.status, 'processing')
      )
    )
}

export async function markStaleProcessingMessagesFailed(
  db: AppDatabase,
  workspaceId: string,
  threadId: string,
  now: Date
): Promise<void> {
  await db
    .update(aiChatMessages)
    .set({ status: 'failed', content: CHAT_STALE_FAILED_TEXT, updatedAt: now })
    .where(
      and(
        eq(aiChatMessages.workspaceId, workspaceId),
        eq(aiChatMessages.threadId, threadId),
        eq(aiChatMessages.status, 'processing'),
        lt(aiChatMessages.createdAt, new Date(now.getTime() - CHAT_STALE_TIMEOUT_MS)),
        isNull(aiChatMessages.deletedAt)
      )
    )
}
