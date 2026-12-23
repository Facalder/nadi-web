import { Badge } from '@/components/ui/badge'
import {
  Panel,
  PanelContent,
  PanelDescription,
  PanelHeader,
  PanelTitle
} from '@/components/ui/panel'
import type { DataSetupMode, InvitableRole, OnboardingDraft } from '@/features/onboarding/types'
import type { BusinessType } from '@/shared/enums'

export const BUSINESS_TYPE_LABELS: Record<BusinessType, string> = {
  coffee_shop: 'Kedai kopi',
  fashion: 'Busana & ritel pakaian',
  catering: 'Katering',
  retail: 'Toko ritel',
  culinary: 'Kuliner & restoran'
}

export const BUSINESS_TYPE_DESCRIPTIONS: Record<BusinessType, string> = {
  coffee_shop: 'Menu minuman, bahan baku, dan transaksi kasir cepat.',
  fashion: 'Varian ukuran, stok produk jadi, dan promo musiman.',
  catering: 'Pesanan paket, jadwal produksi, dan daftar pelanggan.',
  retail: 'Katalog barang harian, pemasok, dan ringkasan stok.',
  culinary: 'Resep bahan, alur dapur, dan laporan penjualan harian.'
}

export const DATA_SETUP_LABELS: Record<DataSetupMode, string> = {
  empty: 'Mulai dari ruang kerja kosong',
  import_csv: 'Impor katalog dari CSV atau Excel',
  pos_first: 'Langsung catat transaksi kasir harian'
}

export const ROLE_LABELS: Record<InvitableRole, string> = {
  manager: 'Manajer',
  cashier: 'Kasir',
  staff: 'Staf'
}

export function slugifyWorkspace(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replaceAll(/[^a-z0-9\s-]/g, '')
    .replaceAll(/\s+/g, '-')
    .replaceAll(/-+/g, '-')
    .replaceAll(/^-|-$/g, '')
    .slice(0, 48)
}

export function OnboardingPreview({ draft }: { draft: OnboardingDraft }) {
  const displayName = draft.workspaceName.trim() || 'Nama usaha belum diisi'
  const slug = slugifyWorkspace(draft.workspaceName) || 'ruang-kerja-baru'

  return (
    <Panel variant="muted" className="rounded-3xl">
      <PanelHeader className="py-4">
        <div className="min-w-0">
          <PanelTitle className="truncate text-base">{displayName}</PanelTitle>
          <PanelDescription className="type-mono truncate">nadi.app/{slug}</PanelDescription>
        </div>
        <Badge variant="secondary">{BUSINESS_TYPE_LABELS[draft.businessType]}</Badge>
      </PanelHeader>
      <PanelContent className="flex flex-col gap-4">
        <dl className="grid grid-cols-1 gap-3 text-sm">
          <div className="flex items-center justify-between gap-4 border-b border-border pb-3">
            <dt className="text-muted-foreground">Zona waktu</dt>
            <dd className="type-mono font-medium text-foreground">{draft.timezone}</dd>
          </div>
          <div className="flex items-center justify-between gap-4 border-b border-border pb-3">
            <dt className="text-muted-foreground">Mata uang</dt>
            <dd className="type-mono font-medium text-foreground">IDR</dd>
          </div>
          <div className="flex flex-col gap-1 border-b border-border pb-3">
            <dt className="text-muted-foreground">Sumber data awal</dt>
            <dd className="font-medium text-foreground">{DATA_SETUP_LABELS[draft.dataSetup]}</dd>
          </div>
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-4">
              <dt className="text-muted-foreground">Undangan anggota</dt>
              <dd className="type-numeric font-medium text-foreground">
                {draft.invites.length} orang
              </dd>
            </div>
            {draft.invites.length > 0 ? (
              <ul className="flex flex-col gap-1.5">
                {draft.invites.map((invite) => (
                  <li
                    key={invite.email}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border bg-popover px-3 py-1.5 text-xs"
                  >
                    <span className="truncate text-foreground">{invite.email}</span>
                    <span className="shrink-0 text-muted-foreground">
                      {ROLE_LABELS[invite.role]}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-muted-foreground">
                Belum ada undangan. Anggota dapat ditambahkan kapan saja.
              </p>
            )}
          </div>
        </dl>
      </PanelContent>
    </Panel>
  )
}
