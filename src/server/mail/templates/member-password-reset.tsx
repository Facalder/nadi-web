import {
  EmailButton,
  EmailCallout,
  EmailHeading,
  EmailKeyValuePanel,
  EmailParagraph
} from '../components/email-blocks'
import { EmailLayout } from '../components/email-layout'
import { formatEmailDateTime } from '../../../shared/email-theme'

export type MemberPasswordResetEmailProps = {
  memberName: string
  workspaceName: string
  resetByName: string
  resetAt: string
  loginUrl: string
  appUrl?: string
  logoUrl?: string
}

export function MemberPasswordResetEmail({
  memberName = '',
  workspaceName = 'Toko Nadi',
  resetByName = 'Pemilik Toko',
  resetAt = '',
  loginUrl = '#',
  appUrl,
  logoUrl
}: MemberPasswordResetEmailProps) {
  const displayName = memberName.trim() || 'Rekan Tim'

  return (
    <EmailLayout
      preview={`Kata sandi akun kamu di ${workspaceName} telah di-reset.`}
      workspaceName={workspaceName}
      appUrl={appUrl}
      logoUrl={logoUrl}
      footerNote="Jika kamu tidak meminta pengaturan ulang ini, segera konfirmasi ke pemilik toko."
    >
      <EmailHeading>Kata sandi akun di-reset</EmailHeading>
      <EmailParagraph>Halo {displayName},</EmailParagraph>
      <EmailParagraph>
        {resetByName} baru saja mengatur ulang kata sandi akun karyawan kamu di {workspaceName}.
        Seluruh sesi aktif kamu di perangkat lain telah ditutup otomatis.
      </EmailParagraph>
      <EmailKeyValuePanel
        items={[
          { label: 'Toko', value: workspaceName },
          { label: 'Direset oleh', value: resetByName },
          { label: 'Waktu reset', value: formatEmailDateTime(resetAt) }
        ]}
      />
      <EmailButton href={loginUrl}>Masuk dan ganti kata sandi</EmailButton>
      <EmailCallout tone="warning" title="Minta kata sandi sementara">
        Kata sandi sementara tidak dikirim lewat email demi keamanan. Minta kata sandi tersebut
        langsung kepada {resetByName}, lalu ganti dengan kata sandi pribadi saat masuk.
      </EmailCallout>
    </EmailLayout>
  )
}

MemberPasswordResetEmail.PreviewProps = {
  memberName: 'Dina Kusuma',
  workspaceName: 'Kopi Nadi Pusat',
  resetByName: 'Raka Pratama',
  resetAt: '2026-12-24T00:45:00+07:00',
  loginUrl: 'https://nadi.app/login',
  appUrl: 'https://nadi.app'
} satisfies MemberPasswordResetEmailProps

export default MemberPasswordResetEmail
