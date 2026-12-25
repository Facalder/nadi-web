'use client'

import { useState } from 'react'
import { InfoIcon, WarningCircleIcon } from '@phosphor-icons/react'
import { PageHeaderLink } from '@/components/layout/page-header'
import {
  AccessDeniedState,
  DataErrorState,
  DataLoadingState
} from '@/components/layout/state-views'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useAuthMeQuery } from '@/features/auth'
import { hasPermission } from '@/shared/permissions'
import { ROUTES } from '@/shared/routes'
import { useGovernancePolicyQuery, useSettingsMutations } from '../hooks/use-settings'
import { HaltAssistantDialog } from './halt-assistant-dialog'
import { PolicyFormCard } from './policy-form-card'
import { SettingsRow } from './settings-row'

export function AssistantSettingsView() {
  const meQuery = useAuthMeQuery(true)
  const permissions = meQuery.data?.activeWorkspace?.effectivePermissions ?? []
  const canRead = hasPermission(permissions, 'ai:read')
  const canGovern = hasPermission(permissions, 'ai:governance')
  const [haltOpen, setHaltOpen] = useState(false)
  const query = useGovernancePolicyQuery(canRead)
  const mutations = useSettingsMutations()
  const halted = query.data?.killSwitchActive ?? false

  if (meQuery.isPending) return <DataLoadingState rows={3} />
  if (!canRead) return <AccessDeniedState />

  return (
    <SettingsRow
      title="Aturan Asisten"
      description="Jadwal pemeriksaan otomatis dan batas nominal yang boleh diajukan asisten."
      actions={
        <PageHeaderLink href={ROUTES.APPROVALS} variant="outline">
          Lihat Perlu Izin
        </PageHeaderLink>
      }
    >
      {query.isPending ? (
        <DataLoadingState />
      ) : query.isError ? (
        <DataErrorState onRetry={() => void query.refetch()} />
      ) : (
        <div className="flex flex-col gap-5">
          <Alert variant={halted ? 'destructive' : 'info'} role={halted ? 'alert' : 'status'}>
            {halted ? <WarningCircleIcon aria-hidden="true" /> : <InfoIcon aria-hidden="true" />}
            <AlertTitle>
              {halted
                ? 'Asisten sedang dihentikan sementara'
                : 'Asisten berjalan aman dengan izinmu'}
            </AlertTitle>
            <AlertDescription>
              {halted
                ? `Alasan: ${query.data.killSwitchReason ?? 'Dihentikan'}. Kasir tetap normal.`
                : 'Hentikan saran otomatis kapan saja tanpa mengganggu kasir.'}
            </AlertDescription>
            {canGovern && (
              <AlertAction>
                {halted ? (
                  <Button
                    type="button"
                    size="sm"
                    disabled={mutations.resumeAssistant.isPending}
                    onClick={() => mutations.resumeAssistant.mutate()}
                  >
                    Aktifkan Kembali
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    onClick={() => setHaltOpen(true)}
                  >
                    Hentikan Asisten
                  </Button>
                )}
              </AlertAction>
            )}
          </Alert>
          <PolicyFormCard
            policy={query.data}
            canGovern={canGovern}
            pending={mutations.savePolicy.isPending}
            onSave={async (p) => {
              await mutations.savePolicy.mutateAsync(p)
            }}
          />
          <HaltAssistantDialog
            open={haltOpen}
            pending={mutations.haltAssistant.isPending}
            onOpenChange={setHaltOpen}
            onHalt={async (reason) => {
              await mutations.haltAssistant.mutateAsync(reason)
            }}
          />
        </div>
      )}
    </SettingsRow>
  )
}
