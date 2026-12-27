'use client'

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'

const CHAT_PIN_KEY = 'nadi:chat:pinned'
const CHAT_OPEN_KEY = 'nadi:chat:open'

function subscribeWideDesktop(callback: () => void) {
  const mq = window.matchMedia('(min-width: 1280px)')
  mq.addEventListener('change', callback)
  return () => mq.removeEventListener('change', callback)
}

export function useIsWideDesktop() {
  return useSyncExternalStore(
    subscribeWideDesktop,
    () => window.matchMedia('(min-width: 1280px)').matches,
    () => false
  )
}

function readBoolStorage(key: string, fallback: boolean): boolean {
  try {
    const raw = window.localStorage.getItem(key)
    return raw === null ? fallback : raw === 'true'
  } catch {
    return fallback
  }
}

function writeBoolStorage(key: string, value: boolean) {
  try {
    window.localStorage.setItem(key, String(value))
  } catch {
    return
  }
}

export function useChatDockState(isWideDesktop: boolean) {
  const [hydrated, setHydrated] = useState(false)
  const [chatOpenState, setChatOpenState] = useState(false)
  const [chatClosing, setChatClosing] = useState(false)
  const [chatPinnedState, setChatPinnedState] = useState(true)
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  )

  const chatPinned = hydrated
    ? chatPinnedState
    : mounted
      ? readBoolStorage(CHAT_PIN_KEY, true)
      : true
  const chatOpen = hydrated
    ? chatOpenState
    : mounted && isWideDesktop && chatPinned
      ? readBoolStorage(CHAT_OPEN_KEY, true)
      : false

  const setChatOpen = useCallback(
    (next: boolean) => {
      setHydrated(true)
      setChatPinnedState(chatPinned)
      setChatOpenState(next)
      writeBoolStorage(CHAT_OPEN_KEY, next)
    },
    [chatPinned]
  )

  const togglePin = useCallback(() => {
    const next = !chatPinned
    setHydrated(true)
    setChatPinnedState(next)
    setChatOpenState(chatOpen)
    writeBoolStorage(CHAT_PIN_KEY, next)
    writeBoolStorage(CHAT_OPEN_KEY, chatOpen)
  }, [chatPinned, chatOpen])

  const closeDocked = useCallback(() => {
    if (!isWideDesktop || !chatPinned) {
      setChatOpen(false)
      return
    }
    setChatClosing(true)
    window.setTimeout(() => {
      setChatOpen(false)
      setChatClosing(false)
    }, 180)
  }, [isWideDesktop, chatPinned, setChatOpen])

  return { chatOpen, setChatOpen, chatClosing, chatPinned, togglePin, closeDocked }
}

export function useChatShortcut(enabled: boolean, onToggle: () => void) {
  useEffect(() => {
    if (!enabled) return
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'j') {
        event.preventDefault()
        onToggle()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [enabled, onToggle])
}
