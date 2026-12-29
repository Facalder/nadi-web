'use client'

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'

export type DockPanelKind = 'chat' | 'notifications' | 'revenue' | 'approvals'

const CHAT_PIN_KEY = 'nadi:chat:pinned'
const CHAT_OPEN_KEY = 'nadi:chat:open'
const DOCK_PANEL_KEY = 'nadi:dock:panel'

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

function readPanelStorage(): DockPanelKind {
  try {
    const raw = window.localStorage.getItem(DOCK_PANEL_KEY)
    if (raw === 'notifications' || raw === 'revenue' || raw === 'approvals') return raw
    return 'chat'
  } catch {
    return 'chat'
  }
}

function writeStorage(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    return
  }
}

export function useChatDockState(isWideDesktop: boolean) {
  const [hydrated, setHydrated] = useState(false)
  const [activePanelState, setActivePanelState] = useState<DockPanelKind | null>(null)
  const [closing, setClosing] = useState(false)
  const [openSeq, setOpenSeq] = useState(0)
  const [pinnedState, setPinnedState] = useState(true)
  const closeTimerRef = useRef<number | null>(null)
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  )

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current)
      closeTimerRef.current = null
    }
  }, [])

  useEffect(() => clearCloseTimer, [clearCloseTimer])

  const pinned = hydrated ? pinnedState : mounted ? readBoolStorage(CHAT_PIN_KEY, true) : true
  const activePanel: DockPanelKind | null = hydrated
    ? activePanelState
    : mounted && isWideDesktop && pinned && readBoolStorage(CHAT_OPEN_KEY, true)
      ? readPanelStorage()
      : null

  const openPanel = useCallback(
    (panel: DockPanelKind | null) => {
      clearCloseTimer()
      setClosing(false)
      setHydrated(true)
      setPinnedState(pinned)
      setActivePanelState(panel)
      if (panel !== null) setOpenSeq((prev) => prev + 1)
      writeStorage(CHAT_OPEN_KEY, String(panel !== null))
      if (panel !== null) writeStorage(DOCK_PANEL_KEY, panel)
    },
    [pinned, clearCloseTimer]
  )

  const togglePin = useCallback(() => {
    const next = !pinned
    clearCloseTimer()
    setClosing(false)
    setHydrated(true)
    setPinnedState(next)
    setActivePanelState(activePanel)
    writeStorage(CHAT_PIN_KEY, String(next))
    writeStorage(CHAT_OPEN_KEY, String(activePanel !== null))
  }, [pinned, activePanel, clearCloseTimer])

  const closeDocked = useCallback(() => {
    if (!isWideDesktop || !pinned) {
      openPanel(null)
      return
    }
    clearCloseTimer()
    setClosing(true)
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null
      openPanel(null)
    }, 220)
  }, [isWideDesktop, pinned, openPanel, clearCloseTimer])

  const togglePanel = useCallback(
    (panel: DockPanelKind) => {
      if (activePanel === panel && !closing) closeDocked()
      else openPanel(panel)
    },
    [activePanel, closing, closeDocked, openPanel]
  )

  return {
    activePanel,
    chatOpen: activePanel === 'chat',
    notificationsOpen: activePanel === 'notifications',
    revenueOpen: activePanel === 'revenue',
    approvalsOpen: activePanel === 'approvals',
    chatClosing: closing,
    chatPinned: pinned,
    openSeq,
    openPanel,
    togglePanel,
    togglePin,
    closeDocked
  }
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
