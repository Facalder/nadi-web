'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef } from 'react'
import { notifyWarning } from '@/lib/api-feedback'
import { toast } from '@/lib/toast'
import { incidentHref } from '../incident-links'
import type { IncidentDto } from '../types'
import { playAdminAlertSound } from './admin-alert-sound'

export function useIncidentToasts(incidents: readonly IncidentDto[] | undefined): void {
  const router = useRouter()
  const knownRef = useRef<Map<string, string> | null>(null)

  useEffect(() => {
    if (!incidents) return
    const known = knownRef.current
    const current = new Map(incidents.map((incident) => [incident.id, incident.severity]))
    knownRef.current = current
    if (!known) return
    const fresh = incidents.filter(
      (incident) =>
        !incident.seen &&
        incident.severity !== 'info' &&
        known.get(incident.id) !== incident.severity
    )
    if (fresh.length === 0) return

    const hasSystemFailure = fresh.some(
      (incident) => incident.scope === 'system' || incident.severity === 'critical'
    )
    void playAdminAlertSound(hasSystemFailure ? 'failure' : 'system')

    for (const incident of fresh) {
      const options = {
        category: incident.scope === 'system' ? 'admin:system-failure' : 'admin:incident',
        categoryLabel: incident.scope === 'system' ? 'Kegagalan sistem' : 'Masalah baru',
        action: { label: 'Buka', onClick: () => router.push(incidentHref(incident.id)) }
      }
      if (incident.severity === 'critical') {
        toast.error(incident.title, { description: incident.summary, ...options })
      } else {
        notifyWarning(incident.title, incident.summary, options)
      }
    }
  }, [incidents, router])
}
