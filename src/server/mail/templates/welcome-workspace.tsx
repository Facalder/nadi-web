import {
  EmailButtonRow,
  EmailCallout,
  EmailHeading,
  EmailKeyValuePanel,
  EmailParagraph
} from '../components/email-blocks'
import { EmailLayout } from '../components/email-layout'

export type WelcomeWorkspaceEmailProps = {
  ownerName: string
  workspaceName: string
  businessTypeLabel: string
  timezone: string
  initialProductCount: number
  dashboardUrl: string
  posUrl: string
  appUrl?: string
  logoUrl?: string
}

export function WelcomeWorkspaceEmail({
  ownerName = '',
  workspaceName = 'Toko Nadi',
  businessTypeLabel = '',
  timezone = 'Asia/Jakarta (WIB)',
  initialProductCount = 0,
  dashboardUrl = '#',
  posUrl = '#',
  appUrl,
  logoUrl
}: WelcomeWorkspaceEmailProps) {
  const displayName = ownerName.trim() || 'Pemilik Usaha'
  const productSummary =
    initialProductCount > 0 ? `${initialProductCount} barang siap jual` : 'Belum ada barang awal'

  return (
    <EmailLayout
      preview={`Toko ${workspaceName} siap dipakai di Nadi Web.`}
      workspaceName={workspaceName}
      appUrl={appUrl}
      logoUrl={logoUrl}
      footerNote="Kamu menerima email ini karena baru saja menyelesaikan penyiapan toko di Nadi Web."
    >
      <EmailHeading>Toko {workspaceName} siap dipakai</EmailHeading>
      <EmailParagraph>Halo {displayName},</EmailParagraph>
      <EmailParagraph>
        Ruang kerja toko kamu sudah aktif dan siap digunakan untuk mencatat transaksi, memantau
        stok, serta melihat ringkasan harian.
      </EmailParagraph>
      <EmailKeyValuePanel
        items={[
          { label: 'Nama toko', value: workspaceName },
          { label: 'Jenis usaha', value: businessTypeLabel },
          { label: 'Zona waktu', value: timezone },
          { label: 'Katalog awal', value: productSummary }
        ]}
      />
      <EmailButtonRow
        primary={{ href: dashboardUrl, label: 'Buka dashboard toko' }}
        secondary={{ href: posUrl, label: 'Mulai transaksi kasir' }}
      />
      <EmailCallout tone="info" title="Langkah berikutnya">
        Tambahkan kasir atau manajer langsung dari menu Tim di dashboard tanpa menunggu undangan
        email terpisah.
      </EmailCallout>
    </EmailLayout>
  )
}

WelcomeWorkspaceEmail.PreviewProps = {
  ownerName: 'Raka Pratama',
  workspaceName: 'Kopi Nadi Pusat',
  businessTypeLabel: 'Kedai kopi',
  timezone: 'Asia/Jakarta (WIB)',
  initialProductCount: 12,
  dashboardUrl: 'https://nadi.app/dashboard',
  posUrl: 'https://nadi.app/pos',
  appUrl: 'https://nadi.app'
} satisfies WelcomeWorkspaceEmailProps

export default WelcomeWorkspaceEmail
