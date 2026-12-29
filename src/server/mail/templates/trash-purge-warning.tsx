import { EmailButton, EmailCallout, EmailHeading, EmailParagraph } from '../components/email-blocks'
import { EmailDataTable } from '../components/email-data'
import { EmailLayout } from '../components/email-layout'
import { getPublicEnv } from '../../../shared/env'
import { formatEmailDateTime } from '../../../shared/email-theme'

export type TrashPurgeItem = {
  displayName: string
  entityLabel: string
  purgeAfter: string
}

export type TrashPurgeWarningEmailProps = {
  recipientName: string
  workspaceName: string
  items: readonly TrashPurgeItem[]
  trashUrl: string
  appUrl?: string
  logoUrl?: string
}

export function TrashPurgeWarningEmail({
  recipientName = '',
  workspaceName = 'Toko Nadi',
  items = [],
  trashUrl = '#',
  appUrl,
  logoUrl
}: TrashPurgeWarningEmailProps) {
  const displayName = recipientName.trim() || 'Pemilik Toko'
  const retentionDays = getPublicEnv().NEXT_PUBLIC_TRASH_RETENTION_DAYS
  const rows = items
    .slice(0, 10)
    .map((item) => [item.displayName, item.entityLabel, formatEmailDateTime(item.purgeAfter)])

  return (
    <EmailLayout
      preview={`${items.length} data di Sampah ${workspaceName} akan dihapus permanen.`}
      workspaceName={workspaceName}
      appUrl={appUrl}
      logoUrl={logoUrl}
      footerNote={`Data di Sampah disimpan ${retentionDays} hari sebelum dibersihkan secara permanen.`}
    >
      <EmailHeading>Pengingat penghapusan permanen</EmailHeading>
      <EmailParagraph>Halo {displayName},</EmailParagraph>
      <EmailParagraph>
        Terdapat {items.length} data di Sampah {workspaceName} yang mendekati batas masa simpan{' '}
        {retentionDays} hari dan akan segera dihapus permanen bersama berkas terkaitnya.
      </EmailParagraph>
      <EmailDataTable
        caption={`Daftar item Sampah di ${workspaceName}`}
        columns={[
          { header: 'Nama data', align: 'left' },
          { header: 'Jenis', align: 'left' },
          { header: 'Jadwal hapus', align: 'right', mono: true }
        ]}
        rows={rows}
      />
      <EmailCallout tone="warning" title="Tindakan permanen tidak bisa dibatalkan">
        Pulihkan item yang masih diperlukan sebelum jadwal penghapusan otomatis dijalankan.
      </EmailCallout>
      <EmailButton href={trashUrl}>Tinjau halaman Sampah</EmailButton>
    </EmailLayout>
  )
}

TrashPurgeWarningEmail.PreviewProps = {
  recipientName: 'Raka Pratama',
  workspaceName: 'Kopi Nadi Pusat',
  items: [
    {
      displayName: 'Menu Kopi Susu Musiman',
      entityLabel: 'Produk',
      purgeAfter: '2026-12-27T18:00:00+07:00'
    },
    {
      displayName: 'impor-stok-lama.csv',
      entityLabel: 'Berkas impor',
      purgeAfter: '2026-12-28T18:00:00+07:00'
    }
  ],
  trashUrl: 'https://nadi.app/dashboard?tab=trash',
  appUrl: 'https://nadi.app'
} satisfies TrashPurgeWarningEmailProps

export default TrashPurgeWarningEmail
