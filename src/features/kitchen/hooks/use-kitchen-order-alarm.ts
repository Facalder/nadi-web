'use client'

import { useEffect, useMemo, useState } from 'react'
import { safeStorage } from '@/lib/safe-storage'
import { playIncomingOrderRingtone, stopIncomingOrderRingtone } from './kitchen-helpers'
import { useKitchenQueueQuery } from './use-kitchen'

const RING_REPEAT_DELAY_MS = 500

function isKitchenSoundAllowed(): boolean {
  return safeStorage.get('kitchen_sound') !== 'false'
}

export function useKitchenOrderAlarm(params: {
  enabled: boolean
  isOnKitchenPage: boolean
  workspaceId: string | undefined
}) {
  const shouldMonitor = params.enabled && !params.isOnKitchenPage && Boolean(params.workspaceId)
  const queueQuery = useKitchenQueueQuery(shouldMonitor)
  const [silencedIds, setSilencedIds] = useState<string[]>([])
  const [autoplayBlocked, setAutoplayBlocked] = useState(false)

  const queuedOrders = useMemo(
    () => (queueQuery.data ?? []).filter((order) => order.fulfillmentStatus === 'queued'),
    [queueQuery.data]
  )
  const queuedIds = useMemo(() => queuedOrders.map((order) => order.id), [queuedOrders])
  const hasUnsilencedOrder = useMemo(
    () => queuedIds.some((id) => !silencedIds.includes(id)),
    [queuedIds, silencedIds]
  )
  const shouldRing = shouldMonitor && queuedIds.length > 0 && hasUnsilencedOrder

  useEffect(() => {
    if (!shouldRing) {
      stopIncomingOrderRingtone()
      return
    }
    if (!isKitchenSoundAllowed()) {
      stopIncomingOrderRingtone()
      return
    }

    let cancelled = false
    let blocked = false
    let repeatTimerId: number | null = null

    const clearRepeatTimer = () => {
      if (repeatTimerId !== null) {
        window.clearTimeout(repeatTimerId)
        repeatTimerId = null
      }
    }

    const triggerRing = () => {
      if (cancelled || !isKitchenSoundAllowed()) return
      clearRepeatTimer()
      void playIncomingOrderRingtone(() => {
        if (cancelled || !isKitchenSoundAllowed()) return
        repeatTimerId = window.setTimeout(triggerRing, RING_REPEAT_DELAY_MS)
      }).then((played) => {
        if (cancelled) return
        blocked = !played
        setAutoplayBlocked(blocked)
      })
    }

    triggerRing()
    const handleUnlock = () => {
      if (!blocked) return
      triggerRing()
    }
    window.addEventListener('pointerdown', handleUnlock, { passive: true })
    window.addEventListener('keydown', handleUnlock)

    return () => {
      cancelled = true
      clearRepeatTimer()
      window.removeEventListener('pointerdown', handleUnlock)
      window.removeEventListener('keydown', handleUnlock)
      stopIncomingOrderRingtone()
    }
  }, [shouldRing])

  function silenceCurrentOrders() {
    stopIncomingOrderRingtone()
    setSilencedIds(queuedIds)
  }

  function resumeRingtone() {
    setSilencedIds([])
    void playIncomingOrderRingtone().then((played) => setAutoplayBlocked(!played))
  }

  return {
    queuedCount: shouldMonitor ? queuedOrders.length : 0,
    isSilenced: !hasUnsilencedOrder && queuedIds.length > 0,
    isRinging: shouldRing && !autoplayBlocked && isKitchenSoundAllowed(),
    autoplayBlocked: shouldRing && autoplayBlocked,
    silenceCurrentOrders,
    resumeRingtone
  }
}
