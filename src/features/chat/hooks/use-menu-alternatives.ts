'use client'

import { useCallback, useEffect, useState } from 'react'
import { readDraftJson, writeDraftJson } from '@/lib/draft-storage'
import type { ChatMessage } from '../types'

const FRESH_MS = 30 * 60_000
const STOP_PATTERN = /^\s*(stop|cukup|berhenti|sudah cukup)\b/i
const MENU_TITLE_PREFIX = 'Menu baru:'

export const isStopRequest = (text: string) => STOP_PATTERN.test(text)

export function findRejectedMenu(messages: readonly ChatMessage[], now: number) {
  const last = messages.at(-1)
  const proposal = last?.proposal
  if (!last || !proposal || proposal.status !== 'rejected') return null
  if (!proposal.title.startsWith(MENU_TITLE_PREFIX)) return null
  return now - new Date(last.createdAt).getTime() <= FRESH_MS ? proposal : null
}

export function useMenuAlternatives(params: {
  threadId: string | null
  messages: readonly ChatMessage[]
  sending: boolean
  send: (text: string) => void
}) {
  const { threadId, messages, sending, send } = params
  const stopKey = `chat:alt-stop:${threadId ?? 'new'}`
  const [stopVersion, setStopVersion] = useState(0)
  const stopped = threadId !== null && readDraftJson(stopKey, false)

  const setStopped = useCallback(
    (value: boolean) => {
      writeDraftJson(stopKey, value)
      setStopVersion((version) => version + 1)
    },
    [stopKey]
  )

  useEffect(() => {
    if (sending || threadId === null || readDraftJson(stopKey, false)) return
    const rejected = findRejectedMenu(messages, Date.now())
    if (!rejected) return
    const claimKey = `chat:alt:${rejected.id}`
    if (readDraftJson(claimKey, false)) return
    writeDraftJson(claimKey, true)
    const name = rejected.title.slice(MENU_TITLE_PREFIX.length).trim()
    send(`Aku tolak ${name}. Rekomendasikan satu menu lain yang berbeda.`)
  }, [messages, sending, send, threadId, stopKey, stopVersion])

  const latest = messages.at(-1)?.proposal
  const offering =
    Boolean(latest?.title.startsWith(MENU_TITLE_PREFIX)) &&
    (latest?.status === 'pending_approval' || latest?.status === 'rejected')
  return { canStop: offering && !stopped, setStopped }
}
