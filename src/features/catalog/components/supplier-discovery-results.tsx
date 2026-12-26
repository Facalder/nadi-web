'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import type { SupplierSearchResultDto } from '@/shared/supplier-discovery'
import type { SupplierSavePayload } from '../types'

const linkClass =
  'text-sm font-medium text-primary hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none'

export function SupplierDiscoveryResults({
  result,
  canManage,
  saving,
  onSave
}: {
  result: SupplierSearchResultDto | undefined
  canManage: boolean
  saving: boolean
  onSave: (payload: SupplierSavePayload) => void
}) {
  const [savedIds, setSavedIds] = useState<readonly string[]>([])
  if (!result) return null

  return (
    <div className="flex flex-col gap-3" aria-live="polite">
      {result.notice && <p className="text-sm text-muted-foreground">{result.notice}</p>}
      {result.nearby.length > 0 && (
        <ul className="flex flex-col divide-y divide-border">
          {result.nearby.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="text-sm font-medium text-foreground">
                  {item.name} <span className="type-numeric">({item.distanceKm} km)</span>
                </span>
                <span className="text-xs text-muted-foreground">
                  {[item.address, item.phone].filter(Boolean).join(' · ') || 'Alamat belum ada'}
                </span>
                <a href={item.sourceUrl} target="_blank" rel="noreferrer" className={linkClass}>
                  Lihat di peta
                </a>
              </div>
              {canManage && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={saving || savedIds.includes(item.id)}
                  onClick={() => {
                    setSavedIds((ids) => [...ids, item.id])
                    onSave({
                      name: item.name,
                      phone: item.phone,
                      address: item.address,
                      latitude: item.latitude,
                      longitude: item.longitude,
                      leadTimeDays: 2,
                      notes: `Sumber: ${item.sourceUrl}`
                    })
                  }}
                >
                  {savedIds.includes(item.id) ? 'Disimpan' : 'Simpan pemasok'}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {result.web.length > 0 && (
        <div className="flex flex-col gap-1">
          <p className="text-sm font-medium text-foreground">Referensi dari web</p>
          {result.web.map((item) => (
            <a
              key={item.url}
              href={item.url}
              target="_blank"
              rel="noreferrer"
              className={linkClass}
            >
              {item.title}
            </a>
          ))}
        </div>
      )}
      <p className="text-xs text-muted-foreground">Data peta © kontributor OpenStreetMap.</p>
    </div>
  )
}
