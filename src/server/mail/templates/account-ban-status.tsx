import {
  EmailButton,
  EmailCallout,
  EmailHeading,
  EmailKeyValuePanel,
  EmailParagraph
} from '../components/email-blocks'
import { EmailLayout } from '../components/email-layout'
import { formatEmailDateTime } from '../../../shared/email-theme'

export type AccountBanStatusEmailProps = {
  name: string
  status: 'banned' | 'unbanned'
  reason?: string | null
  banExpiresAt?: string | null
  updatedAt: string
  loginUrl: string
  supportEmail?: string
  appUrl?: string
  logoUrl?: string
}

export function AccountBanStatusEmail({
  name = '',
  status = 'banned',
  reason,
  banExpiresAt,
  updatedAt = '',
  loginUrl = '#',
  supportEmail,
  appUrl,
  logoUrl
}: AccountBanStatusEmailProps) {
  const displayName = name.trim() || 'Pengguna Nadi'
  const isBanned = status === 'banned'
  const details = [
    { label: 'Status akun', value: isBanned ? 'Dibatasi sementara' : 'Aktif' },
    { label: 'Waktu pembaruan', value: formatEmailDateTime(updatedAt) },
    ...(isBanned
      ? [
          {
            label: 'Berakhir pada',
            value: banExpiresAt ? formatEmailDateTime(banExpiresAt) : 'Hingga tinjauan selesai'
          }
        ]
      : [])
  ]

  return (
    <EmailLayout
      preview={
        isBanned
          ? 'Akses akun Nadi Web kamu dibatasi sementara.'
          : 'Akses akun Nadi Web kamu sudah dipulihkan.'
      }
      appUrl={appUrl}
      logoUrl={logoUrl}
      footerNote="Pesan keamanan resmi dari administrator Nadi Web."
    >
      <EmailHeading>
        {isBanned ? 'Akses akun dibatasi sementara' : 'Akses akun telah dipulihkan'}
      </EmailHeading>
      <EmailParagraph>Halo {displayName},</EmailParagraph>
      <EmailParagraph>
        {isBanned
          ? 'Akun Nadi Web kamu sedang dibatasi sementara sehingga tidak dapat masuk ke aplikasi selama masa peninjauan berlangsung.'
          : 'Pembatasan akses pada akun Nadi Web kamu telah dicabut. Kamu dapat langsung masuk kembali seperti biasa.'}
      </EmailParagraph>
      <EmailKeyValuePanel items={details} />
      {isBanned && reason ? (
        <EmailCallout tone="destructive" title="Keterangan pembatasan">
          {reason}
        </EmailCallout>
      ) : null}
      <EmailButton href={isBanned && supportEmail ? `mailto:${supportEmail}` : loginUrl}>
        {isBanned ? 'Ajukan peninjauan akun' : 'Masuk ke Nadi Web'}
      </EmailButton>
    </EmailLayout>
  )
}

AccountBanStatusEmail.PreviewProps = {
  name: 'Raka Pratama',
  status: 'banned',
  reason: 'Terdeteksi terlalu banyak percobaan masuk gagal dari alamat IP tidak dikenal.',
  banExpiresAt: '2026-12-25T00:45:00+07:00',
  updatedAt: '2026-12-24T00:45:00+07:00',
  loginUrl: 'https://nadi.app/login',
  supportEmail: 'bantuan@nadi.app',
  appUrl: 'https://nadi.app'
} satisfies AccountBanStatusEmailProps

export default AccountBanStatusEmail
