'use client'

import { Item } from '@/components/ui/item'
import { useState } from 'react'
import { DesktopIcon, SignOutIcon } from '@phosphor-icons/react'
import {
  ConfirmActionDialog,
  DataEmptyState,
  DataErrorState,
  DataLoadingState
} from '@/components/layout/state-views'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { formatDateTimeId } from '@/shared/format'
import { useAccountMutations, useAccountSessionsQuery } from '../hooks/use-settings'
import type { AccountSessionItem } from '../types'
import { SettingsRow } from './settings-row'

const BROWSERS = [
  [/Edg/, 'Edge'],
  [/OPR|Opera/, 'Opera'],
  [/Firefox|FxiOS/, 'Firefox'],
  [/Chrome|CriOS/, 'Chrome'],
  [/Safari/, 'Safari']
] as const

const SYSTEMS = [
  [/iPhone|iPad/, 'iOS'],
  [/Android/, 'Android'],
  [/Windows/, 'Windows'],
  [/Mac OS/, 'macOS'],
  [/Linux/, 'Linux']
] as const

function formatUserAgent(raw: string | null | undefined): string {
  if (!raw) return 'Perangkat tidak dikenal'
  const browser = BROWSERS.find(([pattern]) => pattern.test(raw))?.[1]
  const system = SYSTEMS.find(([pattern]) => pattern.test(raw))?.[1]
  if (browser && system) return `${browser} di ${system}`
  return browser ?? system ?? 'Perangkat tidak dikenal'
}

function formatActivity(device: AccountSessionItem): string {
  if (device.isActiveNow) return 'Aktif sekarang'
  if (!device.lastActiveAt) return 'Belum ada aktivitas tercatat'
  return `Terakhir aktif ${formatDateTimeId(device.lastActiveAt)}`
}

export function AccountSessionsSection() {
  const sessionsQuery = useAccountSessionsQuery()
  const { revokeSession, revokeOtherSessions } = useAccountMutations()
  const [revokeTarget, setRevokeTarget] = useState<AccountSessionItem | 'others' | null>(null)
  const items = sessionsQuery.data ?? []
  const hasOthers = items.some((session) => !session.isCurrent)

  return (
    <SettingsRow
      title="Perangkat Aktif"
      description="Perangkat yang sedang masuk ke akunmu. Keluarkan yang tidak kamu kenal, lalu ganti kata sandi."
      actions={
        hasOthers && (
          <Button
            type="button"
            variant="outline"
            disabled={revokeOtherSessions.isPending}
            onClick={() => setRevokeTarget('others')}
          >
            <SignOutIcon aria-hidden="true" />
            <span>Keluarkan Perangkat Lain</span>
          </Button>
        )
      }
    >
      {sessionsQuery.isPending ? (
        <DataLoadingState rows={2} />
      ) : sessionsQuery.isError && !sessionsQuery.data ? (
        <DataErrorState onRetry={() => void sessionsQuery.refetch()} />
      ) : items.length === 0 ? (
        <DataEmptyState
          title="Tidak ada sesi aktif"
          description="Sesi perangkat yang sedang masuk akan tampil di sini."
        />
      ) : (
        <Item
          variant="outline"
          render={<ul />}
          className="flex flex-col divide-y divide-border rounded-xl border border-border bg-card flex-nowrap items-stretch gap-0 px-0 py-0"
        >
          {items.map((sess) => {
            const isCurrent = sess.isCurrent
            return (
              <li key={sess.id} className="flex flex-wrap items-center justify-between gap-3 p-3.5">
                <div className="flex min-w-0 items-start gap-3">
                  <DesktopIcon
                    weight="duotone"
                    className="mt-0.5 size-5 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-sm font-medium text-foreground">
                        {formatUserAgent(sess.userAgent)}
                      </span>
                      {isCurrent && <Badge variant="default">Perangkat ini</Badge>}
                    </div>
                    <span className="text-xs font-medium text-foreground">
                      {formatActivity(sess)}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {sess.ipAddress ? `IP ${sess.ipAddress} · ` : ''}
                      Masuk {formatDateTimeId(sess.createdAt)} · Berlaku hingga{' '}
                      {formatDateTimeId(sess.expiresAt)}
                    </span>
                  </div>
                </div>
                {!isCurrent && (
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={revokeSession.isPending}
                    aria-label={`Keluarkan ${formatUserAgent(sess.userAgent)}`}
                    onClick={() => setRevokeTarget(sess)}
                  >
                    <SignOutIcon weight="duotone" data-icon="inline-start" aria-hidden="true" />
                    <span>Keluarkan</span>
                  </Button>
                )}
              </li>
            )
          })}
        </Item>
      )}
      <ConfirmActionDialog
        open={revokeTarget !== null}
        onOpenChange={(next) => !next && setRevokeTarget(null)}
        title={
          revokeTarget === 'others'
            ? 'Keluarkan semua perangkat lain?'
            : `Keluarkan ${formatUserAgent(revokeTarget?.userAgent)}?`
        }
        description="Perangkat yang dikeluarkan harus masuk ulang dengan kata sandi."
        confirmLabel="Keluarkan"
        destructive
        onConfirm={() => {
          if (revokeTarget === 'others') revokeOtherSessions.mutate()
          else if (revokeTarget) revokeSession.mutate(revokeTarget.id)
          setRevokeTarget(null)
        }}
      />
    </SettingsRow>
  )
}
