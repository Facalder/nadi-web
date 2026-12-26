'use client'

import { useEffect, useRef, useState } from 'react'
import { useUnloadWarning } from '@/hooks/use-unload-warning'
import { readDraftJson, writeDraftJson } from '@/lib/draft-storage'
import { normalizeOperationalError } from '@/shared/api-error'
import type { ChatAttachmentInput } from '@/shared/chat-schemas'
import type { ChatAttachmentDraft, CreateWorkflowPayload } from '../types'
import { useChatThreadsQuery, useSendChatMessageMutation, useThreadMessagesQuery } from './use-chat'

type PersistedChatState = {
  tab: 'chat' | 'workflows'
  selectedThreadId: string | null
  isNewConversation: boolean
  draft: string
  attachments: ChatAttachmentDraft[]
  suggestedWorkflow: {
    messageId: string
    payload: CreateWorkflowPayload
  } | null
}

const DEFAULT_PERSISTED_CHAT: PersistedChatState = {
  tab: 'chat',
  selectedThreadId: null,
  isNewConversation: false,
  draft: '',
  attachments: [],
  suggestedWorkflow: null
}

function toAttachmentInputs(items: readonly ChatAttachmentDraft[]): ChatAttachmentInput[] {
  return items.map((item) =>
    item.kind === 'image'
      ? { kind: 'image', name: item.name, mimeType: item.mimeType, dataUrl: item.dataUrl }
      : { kind: 'csv', name: item.name, mimeType: item.mimeType, content: item.content }
  )
}

function persistChatState(storageKey: string, state: PersistedChatState): void {
  const saved = writeDraftJson(storageKey, state)
  if (!saved && state.attachments.length > 0) {
    writeDraftJson(storageKey, { ...state, attachments: [] })
  }
}

function useEscapeClose(enabled: boolean, onClose: () => void): void {
  useEffect(() => {
    if (!enabled) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [enabled, onClose])
}

function useChatDraftPersistence(storageKey: string, state: PersistedChatState): void {
  const { tab, selectedThreadId, isNewConversation, draft, attachments, suggestedWorkflow } = state
  useEffect(() => {
    persistChatState(storageKey, {
      tab,
      selectedThreadId,
      isNewConversation,
      draft,
      attachments,
      suggestedWorkflow
    })
  }, [storageKey, tab, selectedThreadId, isNewConversation, draft, attachments, suggestedWorkflow])
}

function formatPendingUserText(clean: string, items: readonly ChatAttachmentDraft[]): string {
  return items.length > 0 ? `${clean}\n\n[Lampiran: ${items.map((a) => a.name).join(', ')}]` : clean
}

export function useChatPanelController(
  workspaceId: string | undefined,
  pinned: boolean | undefined,
  onClose: () => void
) {
  const storageKey = `chat:panel:${workspaceId ?? 'default'}`
  const [initial] = useState(() =>
    readDraftJson<PersistedChatState>(storageKey, DEFAULT_PERSISTED_CHAT)
  )
  const [tab, setTab] = useState<'chat' | 'workflows'>(
    initial.tab === 'workflows' ? 'workflows' : 'chat'
  )
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(
    typeof initial.selectedThreadId === 'string' ? initial.selectedThreadId : null
  )
  const [isNewConversation, setIsNewConversation] = useState(Boolean(initial.isNewConversation))
  const [draft, setDraft] = useState(typeof initial.draft === 'string' ? initial.draft : '')
  const [attachments, setAttachments] = useState<ChatAttachmentDraft[]>(
    Array.isArray(initial.attachments) ? initial.attachments : []
  )
  const [sendError, setSendError] = useState<string | null>(null)
  const [pendingUserText, setPendingUserText] = useState<string | null>(null)
  const [suggestedWorkflow, setSuggestedWorkflow] = useState<{
    messageId: string
    payload: CreateWorkflowPayload
  } | null>(initial.suggestedWorkflow ?? null)
  const inputRef = useRef<HTMLTextAreaElement | null>(null)
  const threadsQuery = useChatThreadsQuery(true)
  const validSelectedThreadId =
    selectedThreadId &&
    (!threadsQuery.data || threadsQuery.data.some((t) => t.id === selectedThreadId))
      ? selectedThreadId
      : null
  const activeThreadId = isNewConversation
    ? null
    : (validSelectedThreadId ?? threadsQuery.data?.[0]?.id ?? null)
  const messagesQuery = useThreadMessagesQuery(activeThreadId)
  const sendMutation = useSendChatMessageMutation()

  useUnloadWarning(sendMutation.isPending)
  useEscapeClose(!pinned, onClose)
  useEffect(() => {
    if (tab === 'chat') inputRef.current?.focus()
  }, [tab])
  useChatDraftPersistence(storageKey, {
    tab,
    selectedThreadId,
    isNewConversation,
    draft: pendingUserText ?? draft,
    attachments,
    suggestedWorkflow
  })

  function resetChatContext(nextThreadId: string | null, newConv: boolean) {
    setTab('chat')
    setSendError(null)
    setSuggestedWorkflow(null)
    setIsNewConversation(newConv)
    setSelectedThreadId(nextThreadId)
    if (newConv) inputRef.current?.focus()
  }

  async function handleSend(text: string) {
    const clean =
      text.trim() || (attachments.length > 0 ? 'Tolong baca dan proses lampiran ini.' : '')
    if (!clean || sendMutation.isPending) return
    const currentAttachments = attachments
    setSendError(null)
    setDraft('')
    setAttachments([])
    setTab('chat')
    setPendingUserText(formatPendingUserText(clean, currentAttachments))
    try {
      const result = await sendMutation.mutateAsync({
        message: clean,
        ...(activeThreadId ? { threadId: activeThreadId } : {}),
        ...(currentAttachments.length > 0
          ? { attachments: toAttachmentInputs(currentAttachments) }
          : {})
      })
      setIsNewConversation(false)
      setSelectedThreadId(result.thread.id)
      setSuggestedWorkflow(
        result.suggestedWorkflow
          ? { messageId: result.assistantMessage.id, payload: result.suggestedWorkflow }
          : null
      )
    } catch (error) {
      setDraft(text.trim())
      setAttachments(currentAttachments)
      setSendError(
        normalizeOperationalError(error).message ||
          'Gagal menghubungi asisten. Periksa koneksi lalu coba lagi.'
      )
    } finally {
      setPendingUserText(null)
    }
  }

  return {
    tab,
    setTab,
    draft,
    setDraft,
    attachments,
    setAttachments,
    sendError,
    setSendError,
    pendingUserText,
    suggestedWorkflow,
    setSuggestedWorkflow,
    inputRef,
    threadsQuery,
    activeThreadId,
    messagesQuery,
    sendMutation,
    resetChatContext,
    handleSend
  }
}
