import { EmailCallout, EmailHeading, EmailOtpBox, EmailParagraph } from '../components/email-blocks'
import { EmailLayout } from '../components/email-layout'

export type WorkspaceDeletionCodeEmailProps = {
  name: string
  workspaceName: string
  code: string
  expiresInLabel?: string
  appUrl?: string
  logoUrl?: string
}

export function WorkspaceDeletionCodeEmail({
  name = '',
  workspaceName = '',
  code = '000000',
  expiresInLabel = '10 menit',
  appUrl,
  logoUrl
}: WorkspaceDeletionCodeEmailProps) {
  const displayName = name.trim() || 'Pemilik Usaha'

  return (
    <EmailLayout
      preview={`Kode hapus toko: ${code} (berlaku ${expiresInLabel}).`}
      appUrl={appUrl}
      logoUrl={logoUrl}
      footerNote="Toko tidak akan dihapus tanpa kode ini."
    >
      <EmailHeading>Kode untuk menghapus toko</EmailHeading>
      <EmailParagraph>Halo {displayName},</EmailParagraph>
      <EmailParagraph>
        Ada permintaan menghapus toko {workspaceName}. Masukkan kode ini di layar hapus toko:
      </EmailParagraph>
      <EmailOtpBox code={code} expiryNote={`Berlaku selama ${expiresInLabel}`} />
      <EmailCallout tone="destructive" title="Bukan kamu yang meminta?">
        Jangan bagikan kode ini. Segera ganti kata sandi, lalu keluarkan perangkat yang tidak kamu
        kenal di Pengaturan, bagian Perangkat Aktif.
      </EmailCallout>
    </EmailLayout>
  )
}

WorkspaceDeletionCodeEmail.PreviewProps = {
  name: 'Bu Sari',
  workspaceName: 'Kopi Senja',
  code: '482910',
  appUrl: 'https://nadi.app'
} satisfies WorkspaceDeletionCodeEmailProps

export default WorkspaceDeletionCodeEmail
