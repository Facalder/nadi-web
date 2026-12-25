'use client'

import { useAuthMeQuery } from '@/features/auth'
import { NotificationPreferencesCard } from '@/features/notifications'
import { SettingsRow } from './settings-row'

export function AccountNotificationsSection() {
  const workspace = useAuthMeQuery(true).data?.activeWorkspace
  return (
    <SettingsRow
      title="Notifikasi"
      description={`Pilih kabar yang muncul di lonceng untuk ${workspace?.workspaceName ?? 'toko aktif'}. Pilihan ini hanya berlaku untukmu dan disimpan per toko.`}
    >
      <NotificationPreferencesCard permissions={workspace?.effectivePermissions ?? []} />
    </SettingsRow>
  )
}
