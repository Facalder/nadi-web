'use client'

import { DataEmptyState, DataErrorState, DataLoadingState } from '@/components/layout/state-views'
import { Card, CardContent } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'
import type { NotificationCategory } from '@/shared/enums'
import { hasPermission, type Permission } from '@/shared/permissions'
import {
  useNotificationMutations,
  useNotificationPreferencesQuery
} from '../hooks/use-notifications'

const CATEGORY_OPTIONS: ReadonlyArray<{
  category: NotificationCategory
  label: string
  description: string
  permission: Permission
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
    description: 'Saat penjualan membuat stok barang menyentuh batas minimum.',
    permission: 'products:read'
  },
  {
    category: 'pos_kitchen',
    label: 'Pesanan dapur baru',
    description: 'Saat kasir mengirim pesanan ke antrean dapur.',
    permission: 'pos:kitchen'
  }
]

export function NotificationPreferencesCard({
  permissions
}: {
  permissions: readonly Permission[]
}) {
  const options = CATEGORY_OPTIONS.filter((item) => hasPermission(permissions, item.permission))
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
    <Card>
      <CardContent className="flex flex-col divide-y divide-border">
        {options.map((item) => (
          <label
            key={item.category}
            htmlFor={`notif-${item.category}`}
            className="flex cursor-pointer items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0"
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
          </label>
        ))}
      </CardContent>
    </Card>
  )
}
