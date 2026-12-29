'use client'

import { useState, useSyncExternalStore } from 'react'
import { DataEmptyState, DataErrorState, DataLoadingState } from '@/components/layout/state-views'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { notifyInfo, notifySuccess } from '@/lib/api-feedback'
import type { NotificationCategory } from '@/shared/enums'
import { hasPermission, type Permission } from '@/shared/permissions'
import {
  getOsNotificationPermission,
  isOsNotificationEnabled,
  requestOsNotificationPermission,
  setOsNotificationEnabled,
  type OsNotificationPermissionState
} from '../hooks/os-notifications'
import {
  isNotificationSoundEnabled,
  playNotificationSound,
  setNotificationSoundEnabled
} from '../hooks/notification-sound'
import {
  useNotificationMutations,
  useNotificationPreferencesQuery
} from '../hooks/use-notifications'

const CATEGORY_OPTIONS: ReadonlyArray<{
  category: NotificationCategory
  label: string
  description: string
  permission?: Permission
}> = [
  {
    category: 'ai_approval',
    label: 'Saran perlu izin',
    description: 'Saat asisten menemukan saran yang menunggu keputusanmu.',
    permission: 'ai:read'
  },
  {
    category: 'stock_alert',
    label: 'Stok menipis',
    description: 'Saat penjualan membuat stok menu atau bahan menyentuh batas minimum.',
    permission: 'products:read'
  },
  {
    category: 'pos_kitchen',
    label: 'Pesanan dapur baru',
    description: 'Saat kasir mengirim pesanan ke antrean dapur.',
    permission: 'pos:kitchen'
  },
  {
    category: 'import',
    label: 'Hasil impor data',
    description: 'Saat unggahan data selesai divalidasi atau perlu diperiksa.',
    permission: 'imports:manage'
  },
  {
    category: 'system',
    label: 'Keamanan dan sistem toko',
    description: 'Saat akses akunmu berubah atau asisten toko dijeda.'
  },
  {
    category: 'product_update',
    label: 'Email kabar fitur baru',
    description:
      'Khusus pemilik toko. Kabar pemeliharaan dan info penting layanan tetap dikirim lewat email.',
    permission: 'workspace:manage'
  }
]

function subscribeNoop(): () => void {
  return () => undefined
}

function OsNotificationToggleRow() {
  const isClient = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false
  )
  const [overridePermission, setOverridePermission] =
    useState<OsNotificationPermissionState | null>(null)
  const [overrideEnabled, setOverrideEnabled] = useState<boolean | null>(null)
  const [requesting, setRequesting] = useState(false)

  if (!isClient) return null
  const permission = overridePermission ?? getOsNotificationPermission()
  const enabled = overrideEnabled ?? (permission === 'granted' && isOsNotificationEnabled())

  if (permission === 'unsupported') return null

  async function handleEnableClick() {
    setRequesting(true)
    const next = await requestOsNotificationPermission()
    setOverridePermission(next)
    setRequesting(false)
    if (next === 'granted') {
      setOverrideEnabled(true)
      notifySuccess('Notifikasi perangkat diaktifkan.')
    } else if (next === 'denied') {
      setOverrideEnabled(false)
      notifyInfo('Izin notifikasi ditolak di browser. Aktifkan lewat pengaturan situs browser.')
    }
  }

  return (
    <Card>
      <CardContent className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-sm font-medium text-foreground">Notifikasi perangkat ini</span>
          <span id="os-notif-desc" className="text-sm text-muted-foreground">
            {permission === 'denied'
              ? 'Diblokir oleh browser. Buka pengaturan situs di browser untuk mengizinkan.'
              : 'Tampilkan pemberitahuan baru di pusat notifikasi Windows, macOS, Linux, atau ponsel.'}
          </span>
        </div>
        {permission === 'granted' ? (
          <Switch
            id="notif-os-device"
            name="osNotifications"
            aria-label="Notifikasi perangkat ini"
            aria-describedby="os-notif-desc"
            checked={enabled}
            onCheckedChange={(checked) => {
              setOsNotificationEnabled(checked)
              setOverrideEnabled(checked)
              notifySuccess(
                checked ? 'Notifikasi perangkat diaktifkan.' : 'Notifikasi perangkat dimatikan.'
              )
            }}
          />
        ) : (
          <Button
            type="button"
            variant="outline"
            disabled={requesting || permission === 'denied'}
            onClick={() => void handleEnableClick()}
          >
            {requesting ? 'Meminta izin…' : 'Aktifkan'}
          </Button>
        )}
      </CardContent>
    </Card>
  )
}

function SoundToggleRow() {
  const stored = useSyncExternalStore(subscribeNoop, isNotificationSoundEnabled, () => true)
  const [override, setOverride] = useState<boolean | null>(null)

  return (
    <Card>
      <CardContent className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-sm font-medium text-foreground">Suara notifikasi</span>
          <span id="sound-notif-desc" className="text-sm text-muted-foreground">
            Bunyikan nada saat ada pemberitahuan baru di perangkat ini.
          </span>
        </div>
        <Switch
          id="notif-sound"
          name="notificationSound"
          aria-label="Suara notifikasi"
          aria-describedby="sound-notif-desc"
          checked={override ?? stored}
          onCheckedChange={(checked) => {
            setNotificationSoundEnabled(checked)
            setOverride(checked)
            if (checked) void playNotificationSound()
          }}
        />
      </CardContent>
    </Card>
  )
}

export function NotificationPreferencesCard({
  permissions
}: {
  permissions: readonly Permission[]
}) {
  const options = CATEGORY_OPTIONS.filter(
    (item) => !item.permission || hasPermission(permissions, item.permission)
  )
  const query = useNotificationPreferencesQuery(options.length > 0)
  const { savePreferences } = useNotificationMutations()

  if (options.length === 0) {
    return (
      <DataEmptyState
        title="Tidak ada notifikasi untuk jabatanmu"
        description="Pilihan akan muncul jika pemilik toko memberi akses ke dapur, stok, atau asisten."
      />
    )
  }
  if (query.isPending) return <DataLoadingState rows={options.length} />
  if (query.isError) return <DataErrorState onRetry={() => void query.refetch()} />

  const muted =
    (savePreferences.isPending && savePreferences.variables?.mutedCategories) ||
    query.data.mutedCategories

  return (
    <div className="flex flex-col gap-4">
      <OsNotificationToggleRow />
      <SoundToggleRow />
      <Card>
        <CardContent className="flex flex-col divide-y divide-border">
          {options.map((item) => (
            <Label
              key={item.category}
              htmlFor={`notif-${item.category}`}
              className="flex cursor-pointer items-center justify-between gap-4 py-3.5 leading-snug font-normal first:pt-0 last:pb-0"
            >
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-sm font-medium text-foreground">{item.label}</span>
                <span id={`notif-${item.category}-desc`} className="text-sm text-muted-foreground">
                  {item.description}
                </span>
              </span>
              <Switch
                id={`notif-${item.category}`}
                name={item.category}
                aria-describedby={`notif-${item.category}-desc`}
                disabled={savePreferences.isPending}
                checked={!muted.includes(item.category)}
                onCheckedChange={(checked) =>
                  savePreferences.mutate({
                    mutedCategories: checked
                      ? muted.filter((category) => category !== item.category)
                      : [...muted, item.category]
                  })
                }
              />
            </Label>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}
