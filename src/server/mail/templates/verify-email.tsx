import {
  EmailButton,
  EmailCallout,
  EmailHeading,
  EmailLinkFallback,
  EmailParagraph
} from '../components/email-blocks'
import { EmailLayout } from '../components/email-layout'

export type VerifyEmailProps = {
  name: string
  url: string
  expiresInLabel?: string
  appUrl?: string
  logoUrl?: string
}

export function VerifyEmail({
  name = '',
  url = '#',
  expiresInLabel = '24 jam',
  appUrl,
  logoUrl
}: VerifyEmailProps) {
  const displayName = name.trim() || 'Pemilik Usaha'

  return (
    <EmailLayout
      preview={`Aktifkan akun Nadi kamu (berlaku ${expiresInLabel}).`}
      appUrl={appUrl}
      logoUrl={logoUrl}
      footerNote="Abaikan pesan ini jika kamu tidak merasa mendaftar di Nadi Web."
    >
      <EmailHeading>Aktifkan akun kamu</EmailHeading>
      <EmailParagraph>Halo {displayName},</EmailParagraph>
      <EmailParagraph>
        Satu langkah lagi sebelum mulai menyiapkan toko di Nadi Web. Tekan tombol di bawah ini untuk
        mengaktifkan alamat email kamu.
      </EmailParagraph>
      <EmailButton href={url}>Aktifkan akun</EmailButton>
      <EmailLinkFallback url={url} />
      <EmailCallout tone="info" title={`Berlaku selama ${expiresInLabel}`}>
        Demi keamanan, tautan aktivasi ini hanya bisa dipakai satu kali dan akan kedaluwarsa secara
        otomatis.
      </EmailCallout>
    </EmailLayout>
  )
}

VerifyEmail.PreviewProps = {
  name: 'Raka Pratama',
  url: 'https://nadi.app/api/v1/auth/verify-email?token=contoh-token-aktivasi',
  expiresInLabel: '24 jam',
  appUrl: 'https://nadi.app'
} satisfies VerifyEmailProps

export default VerifyEmail
