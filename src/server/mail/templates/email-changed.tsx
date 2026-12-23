import {
  EmailButton,
  EmailCallout,
  EmailHeading,
  EmailKeyValuePanel,
  EmailParagraph
} from '../components/email-blocks'
import { EmailLayout } from '../components/email-layout'
import { formatEmailDateTime } from '../../../shared/email-theme'

export type EmailChangedEmailProps = {
  name: string
  previousEmail: string
  newEmail: string
  changedAt: string
  audience: 'previous_address' | 'new_address'
  actionUrl: string
  appUrl?: string
  logoUrl?: string
}

export function EmailChangedEmail({
  name = '',
  previousEmail = '',
  newEmail = '',
  changedAt = '',
  audience = 'previous_address',
  actionUrl = '#',
  appUrl,
  logoUrl
}: EmailChangedEmailProps) {
  const displayName = name.trim() || 'Pengguna Nadi'
  const isPrevious = audience === 'previous_address'

  return (
    <EmailLayout
      preview={`Alamat email akun Nadi Web diubah menjadi ${newEmail}.`}
      appUrl={appUrl}
      logoUrl={logoUrl}
      footerNote="Pesan keamanan ini dikirim ke alamat email lama dan baru saat terjadi perubahan akun."
    >
      <EmailHeading>
        {isPrevious ? 'Email akun kamu telah diubah' : 'Email baru siap digunakan'}
      </EmailHeading>
      <EmailParagraph>Halo {displayName},</EmailParagraph>
      <EmailParagraph>
        {isPrevious
          ? 'Alamat email utama untuk masuk ke akun Nadi Web kamu baru saja diperbarui ke alamat baru berikut.'
          : 'Alamat email ini sekarang aktif sebagai email utama akun Nadi Web kamu.'}
      </EmailParagraph>
      <EmailKeyValuePanel
        items={[
          { label: 'Email sebelumnya', value: previousEmail, mono: true },
          { label: 'Email baru', value: newEmail, mono: true },
          { label: 'Waktu perubahan', value: formatEmailDateTime(changedAt) }
        ]}
      />
      <EmailButton href={actionUrl}>
        {isPrevious ? 'Pulihkan akses akun' : 'Masuk dengan email baru'}
      </EmailButton>
      <EmailCallout
        tone={isPrevious ? 'destructive' : 'info'}
        title={isPrevious ? 'Tidak meminta perubahan ini?' : 'Catatan login berikutnya'}
      >
        {isPrevious
          ? 'Jika perubahan ini tidak kamu lakukan, segera hubungi administrator Nadi Web atau atur ulang kata sandi kamu.'
          : 'Mulai sekarang gunakan email baru ini untuk masuk dan menerima kode verifikasi.'}
      </EmailCallout>
    </EmailLayout>
  )
}

EmailChangedEmail.PreviewProps = {
  name: 'Raka Pratama',
  previousEmail: 'raka.lama@tokokopi.id',
  newEmail: 'raka.baru@tokokopi.id',
  changedAt: '2026-12-24T00:45:00+07:00',
  audience: 'previous_address',
  actionUrl: 'https://nadi.app/forgot-password',
  appUrl: 'https://nadi.app'
} satisfies EmailChangedEmailProps

export default EmailChangedEmail
