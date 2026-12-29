'use client'

import { useEffect, useRef } from 'react'
import type { IncidentDto } from '../types'
import { useMarkIncidentsSeenMutation } from './use-monitoring'

const SEEN_DELAY_MS = 1_500

function isAdminWatching(): boolean {
  return document.visibilityState === 'visible' && document.hasFocus()
}

const seenKeyOf = (incident: IncidentDto) =>
  `${incident.id}:${incident.severity}:${incident.openedAt}`

export function useIncidentSeenTracker(incidents: readonly IncidentDto[]) {
  const listRef = useRef<HTMLUListElement>(null)
  const sentRef = useRef(new Set<string>())
  const { mutate } = useMarkIncidentsSeenMutation()

  useEffect(() => {
    const list = listRef.current
    const sent = sentRef.current
    const pending = new Map(
      incidents
        .filter((incident) => !incident.seen && incident.status === 'open')
        .map((incident) => [incident.id, seenKeyOf(incident)] as const)
        .filter(([, key]) => !sent.has(key))
    )
    if (!list || pending.size === 0) return

    const inView = new Set<string>()
    let timer: number | null = null

    const flush = () => {
      timer = null
      if (!isAdminWatching()) return
      const ids = [...inView].filter((id) => pending.has(id) && !sent.has(pending.get(id) ?? ''))
      if (ids.length === 0) return
      const keys = ids.map((id) => pending.get(id) ?? '')
      keys.forEach((key) => sent.add(key))
      mutate(ids, { onError: () => keys.forEach((key) => sent.delete(key)) })
    }
    const schedule = () => {
      if (timer === null) timer = window.setTimeout(flush, SEEN_DELAY_MS)
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = (entry.target as HTMLElement).dataset.incidentId
          if (!id) continue
          if (entry.isIntersecting) inView.add(id)
          else inView.delete(id)
        }
        schedule()
      },
      { threshold: 0.6 }
    )
    list.querySelectorAll('[data-incident-id]').forEach((node) => observer.observe(node))
    window.addEventListener('focus', schedule)
    document.addEventListener('visibilitychange', schedule)

    return () => {
      if (timer !== null) window.clearTimeout(timer)
      observer.disconnect()
      window.removeEventListener('focus', schedule)
      document.removeEventListener('visibilitychange', schedule)
    }
  }, [incidents, mutate])

  return listRef
}
