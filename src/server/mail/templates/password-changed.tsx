import { Link } from 'react-email'
import {
  EmailButton,
  EmailCallout,
  EmailHeading,
  EmailKeyValuePanel,
  EmailParagraph
} from '../components/email-blocks'
import { EmailLayout } from '../components/email-layout'
import { formatEmailDateTime, sanitizeEmailUrl } from '../../../shared/email-theme'

export type PasswordChangedEmailProps = {
  name: string
  changedAt: string
  source: 'reset_link' | 'first_login' | 'account_settings'
  loginUrl: string
  forgotPasswordUrl: string
  appUrl?: string
  logoUrl?: string
}

const SOURCE_LABELS: Record<PasswordChangedEmailProps['source'], string> = {
  reset_link: 'Tautan atur ulang kata sandi',
  first_login: 'Penggantian kata sandi pertama kali',
  account_settings: 'Pengaturan keamanan akun'
}

export function PasswordChangedEmail({
  name = '',
  changedAt = '',
  source = 'reset_link',
  loginUrl = '#',
  forgotPasswordUrl = '#',
  appUrl,
  logoUrl
}: PasswordChangedEmailProps) {
  const displayName = name.trim() || 'Pengguna Nadi'

  return (
    <EmailLayout
      preview="Kata sandi akun Nadi Web kamu baru saja diperbarui."
      appUrl={appUrl}
      logoUrl={logoUrl}
      footerNote="Pesan keamanan ini dikirim otomatis untuk melindungi akun kamu."
    >
      <EmailHeading>Kata sandi berhasil diperbarui</EmailHeading>
      <EmailParagraph>Halo {displayName},</EmailParagraph>
      <EmailParagraph>
        Kata sandi akun Nadi Web kamu telah diganti. Jika ini memang kamu, tidak ada tindakan
        tambahan yang perlu dilakukan.
      </EmailParagraph>
      <EmailKeyValuePanel
        items={[
          { label: 'Waktu perubahan', value: formatEmailDateTime(changedAt) },
          { label: 'Sumber tindakan', value: SOURCE_LABELS[source] }
        ]}
      />
      <EmailButton href={loginUrl}>Masuk ke Nadi Web</EmailButton>
      <EmailCallout tone="destructive" title="Bukan kamu yang mengubah?">
        Segera atur ulang kata sandi kamu dari{' '}
        <Link
          href={sanitizeEmailUrl(forgotPasswordUrl)}
          style={{ color: 'inherit', textDecoration: 'underline' }}
        >
          halaman lupa kata sandi
        </Link>{' '}
        dan periksa daftar anggota toko kamu.
      </EmailCallout>
    </EmailLayout>
  )
}

PasswordChangedEmail.PreviewProps = {
  name: 'Raka Pratama',
  changedAt: '2026-12-24T00:45:00+07:00',
  source: 'reset_link',
  loginUrl: 'https://nadi.app/login',
  forgotPasswordUrl: 'https://nadi.app/forgot-password',
  appUrl: 'https://nadi.app'
} satisfies PasswordChangedEmailProps

export default PasswordChangedEmail
