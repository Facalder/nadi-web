import {
  EmailButton,
  EmailCallout,
  EmailHeading,
  EmailLinkFallback,
  EmailParagraph
} from '../components/email-blocks'
import { EmailLayout } from '../components/email-layout'

export type ResetPasswordEmailProps = {
  name: string
  url: string
  expiresInLabel?: string
  appUrl?: string
  logoUrl?: string
}

export function ResetPasswordEmail({
  name = '',
  url = '#',
  expiresInLabel = '4 jam',
  appUrl,
  logoUrl
}: ResetPasswordEmailProps) {
  const displayName = name.trim() || 'Pengguna Nadi'

  return (
    <EmailLayout
      preview={`Tautan buat kata sandi baru akun Nadi (berlaku ${expiresInLabel}).`}
      appUrl={appUrl}
      logoUrl={logoUrl}
      footerNote="Jika kamu tidak meminta penggantian kata sandi, abaikan pesan ini. Kata sandi lama kamu tetap aman."
    >
      <EmailHeading>Buat kata sandi baru</EmailHeading>
      <EmailParagraph>Halo {displayName},</EmailParagraph>
      <EmailParagraph>
        Kami menerima permintaan untuk mengatur ulang kata sandi akun Nadi Web kamu. Tekan tombol di
        bawah ini untuk memilih kata sandi baru.
      </EmailParagraph>
      <EmailButton href={url}>Buat kata sandi baru</EmailButton>
      <EmailLinkFallback url={url} />
      <EmailCallout tone="warning" title={`Berlaku selama ${expiresInLabel}`}>
        Setelah kata sandi diganti, semua sesi aktif di perangkat lain akan otomatis keluar demi
        keamanan akun kamu.
      </EmailCallout>
    </EmailLayout>
  )
}

ResetPasswordEmail.PreviewProps = {
  name: 'Raka Pratama',
  url: 'https://nadi.app/api/v1/auth/reset-password/contoh-token-reset?callbackURL=https%3A%2F%2Fnadi.app%2Freset-password',
  expiresInLabel: '4 jam',
  appUrl: 'https://nadi.app'
} satisfies ResetPasswordEmailProps

export default ResetPasswordEmail
