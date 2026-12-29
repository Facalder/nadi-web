import {
  EmailButton,
  EmailHeading,
  EmailKeyValuePanel,
  EmailParagraph
} from '../components/email-blocks'
import { EmailLayout } from '../components/email-layout'
import { getPublicEnv } from '../../../shared/env'
import { formatEmailDateTime } from '../../../shared/email-theme'

export type WorkspaceDeletedEmailProps = {
  name: string
  workspaceName: string
  restoreUntil: string
  dashboardUrl: string
  retentionDays?: number
  appUrl?: string
  logoUrl?: string
}

export function WorkspaceDeletedEmail({
  name = '',
  workspaceName = '',
  restoreUntil = '',
  dashboardUrl = '#',
  retentionDays = getPublicEnv().NEXT_PUBLIC_TRASH_RETENTION_DAYS,
  appUrl,
  logoUrl
}: WorkspaceDeletedEmailProps) {
  const displayName = name.trim() || 'Pemilik Usaha'

  return (
    <EmailLayout
      preview={`Toko ${workspaceName} bisa dipulihkan dalam ${retentionDays} hari.`}
      appUrl={appUrl}
      logoUrl={logoUrl}
      footerNote="Pesan ini dikirim ke pemilik toko setiap kali toko dihapus."
    >
      <EmailHeading>Toko sudah dihapus</EmailHeading>
      <EmailParagraph>Halo {displayName},</EmailParagraph>
      <EmailParagraph>
        Toko {workspaceName} sudah dihapus. Kamu masih bisa memulihkannya dalam {retentionDays}{' '}
        hari, lengkap dengan menu, stok, transaksi, dan karyawannya.
      </EmailParagraph>
      <EmailKeyValuePanel
        items={[{ label: 'Batas pemulihan', value: formatEmailDateTime(restoreUntil) }]}
      />
      <EmailButton href={dashboardUrl}>Buka Nadi</EmailButton>
      <EmailParagraph>
        Cara memulihkan: buka Pengaturan, Akun Saya, Daftar Toko, lalu tekan Pulihkan. Kalau kamu
        tidak punya toko lain, tombol Pulihkan ada di halaman pertama setelah masuk.
      </EmailParagraph>
    </EmailLayout>
  )
}

WorkspaceDeletedEmail.PreviewProps = {
  name: 'Bu Sari',
  workspaceName: 'Kopi Senja',
  restoreUntil: '2027-01-25T10:00:00+07:00',
  dashboardUrl: 'https://nadi.app/dashboard',
  appUrl: 'https://nadi.app'
} satisfies WorkspaceDeletedEmailProps

export default WorkspaceDeletedEmail
