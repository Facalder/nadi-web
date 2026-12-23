import {
  EmailButton,
  EmailCallout,
  EmailHeading,
  EmailKeyValuePanel,
  EmailParagraph
} from '../components/email-blocks'
import { EmailLayout } from '../components/email-layout'
import { formatEmailDateTime } from '../../../shared/email-theme'

export type WorkspaceStatusEmailProps = {
  ownerName: string
  workspaceName: string
  status: 'suspended' | 'active'
  reason?: string | null
  updatedAt: string
  actionUrl: string
  supportEmail?: string
  appUrl?: string
  logoUrl?: string
}

export function WorkspaceStatusEmail({
  ownerName = '',
  workspaceName = 'Toko Nadi',
  status = 'suspended',
  reason,
  updatedAt = '',
  actionUrl = '#',
  supportEmail,
  appUrl,
  logoUrl
}: WorkspaceStatusEmailProps) {
  const displayName = ownerName.trim() || 'Pemilik Usaha'
  const isSuspended = status === 'suspended'

  return (
    <EmailLayout
      preview={
        isSuspended
          ? `Toko ${workspaceName} ditangguhkan sementara.`
          : `Toko ${workspaceName} sudah aktif kembali.`
      }
      workspaceName={workspaceName}
      appUrl={appUrl}
      logoUrl={logoUrl}
      footerNote="Pesan resmi status platform Nadi Web."
    >
      <EmailHeading>
        {isSuspended ? 'Toko ditangguhkan sementara' : 'Toko kembali aktif'}
      </EmailHeading>
      <EmailParagraph>Halo {displayName},</EmailParagraph>
      <EmailParagraph>
        {isSuspended
          ? `Administrator platform telah menangguhkan sementara akses operasional untuk ${workspaceName}. Data toko kamu tetap tersimpan aman.`
          : `Penangguhan untuk ${workspaceName} telah dicabut. Kamu dan seluruh anggota tim dapat kembali mengakses dashboard dan kasir.`}
      </EmailParagraph>
      <EmailKeyValuePanel
        items={[
          { label: 'Nama toko', value: workspaceName },
          { label: 'Status saat ini', value: isSuspended ? 'Ditangguhkan' : 'Aktif' },
          { label: 'Waktu pembaruan', value: formatEmailDateTime(updatedAt) }
        ]}
      />
      {isSuspended && reason ? (
        <EmailCallout tone="destructive" title="Alasan penangguhan">
          {reason}
        </EmailCallout>
      ) : null}
      <EmailButton href={isSuspended && supportEmail ? `mailto:${supportEmail}` : actionUrl}>
        {isSuspended ? 'Hubungi administrator' : 'Buka dashboard toko'}
      </EmailButton>
      {!isSuspended ? (
        <EmailCallout tone="success" title="Layanan berjalan normal">
          Tidak ada tindakan tambahan yang diperlukan untuk melanjutkan operasional harian.
        </EmailCallout>
      ) : null}
    </EmailLayout>
  )
}

WorkspaceStatusEmail.PreviewProps = {
  ownerName: 'Raka Pratama',
  workspaceName: 'Kopi Nadi Pusat',
  status: 'suspended',
  reason: 'Menunggu konfirmasi aktivitas anomali pada transaksi kasir berulang.',
  updatedAt: '2026-12-24T00:45:00+07:00',
  actionUrl: 'https://nadi.app/dashboard',
  supportEmail: 'bantuan@nadi.app',
  appUrl: 'https://nadi.app'
} satisfies WorkspaceStatusEmailProps

export default WorkspaceStatusEmail
