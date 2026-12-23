import { EmailCallout, EmailHeading, EmailOtpBox, EmailParagraph } from '../components/email-blocks'
import { EmailLayout } from '../components/email-layout'

export type OtpEmailPurpose = 'sign-in' | 'email-verification' | 'forget-password' | 'change-email'

export type OtpCodeEmailProps = {
  name: string
  otp: string
  purpose: OtpEmailPurpose
  expiresInLabel?: string
  appUrl?: string
  logoUrl?: string
}

export const OTP_EMAIL_COPY: Record<
  OtpEmailPurpose,
  { subject: string; title: string; action: string; safetyNote: string }
> = {
  'sign-in': {
    subject: 'Kode masuk akun Nadi',
    title: 'Kode masuk akun',
    action: 'masuk ke akun Nadi Web kamu',
    safetyNote: 'Abaikan pesan ini jika kamu tidak sedang mencoba masuk.'
  },
  'email-verification': {
    subject: 'Kode verifikasi email Nadi',
    title: 'Verifikasi email kamu',
    action: 'mengaktifkan alamat email akun Nadi Web kamu',
    safetyNote: 'Abaikan pesan ini jika kamu tidak merasa mendaftar di Nadi Web.'
  },
  'forget-password': {
    subject: 'Kode atur ulang kata sandi Nadi',
    title: 'Atur ulang kata sandi',
    action: 'membuat kata sandi baru untuk akun Nadi Web kamu',
    safetyNote: 'Abaikan pesan ini jika kamu tidak meminta pengaturan ulang kata sandi.'
  },
  'change-email': {
    subject: 'Kode konfirmasi ubah email Nadi',
    title: 'Konfirmasi email baru',
    action: 'mengonfirmasi perubahan alamat email akun Nadi Web kamu',
    safetyNote: 'Segera ganti kata sandi kamu jika kamu tidak meminta perubahan email.'
  }
}

export function OtpCodeEmail({
  name = '',
  otp = '000000',
  purpose = 'email-verification',
  expiresInLabel = '10 menit',
  appUrl,
  logoUrl
}: OtpCodeEmailProps) {
  const displayName = name.trim() || 'Pemilik Usaha'
  const copy = OTP_EMAIL_COPY[purpose]

  return (
    <EmailLayout
      preview={`Kode 6 angka kamu: ${otp} (berlaku ${expiresInLabel}).`}
      appUrl={appUrl}
      logoUrl={logoUrl}
      footerNote={copy.safetyNote}
    >
      <EmailHeading>{copy.title}</EmailHeading>
      <EmailParagraph>Halo {displayName},</EmailParagraph>
      <EmailParagraph>Masukkan kode 6 angka berikut untuk {copy.action}:</EmailParagraph>
      <EmailOtpBox code={otp} expiryNote={`Berlaku selama ${expiresInLabel}`} />
      <EmailCallout tone="warning" title="Jaga kerahasiaan kode ini">
        Jangan berikan kode ini kepada siapa pun, termasuk pihak yang mengaku staf atau pengelola
        Nadi Web.
      </EmailCallout>
    </EmailLayout>
  )
}

OtpCodeEmail.PreviewProps = {
  name: 'Bu Sari',
  otp: '482910',
  purpose: 'email-verification',
  expiresInLabel: '10 menit',
  appUrl: 'https://nadi.app'
} satisfies OtpCodeEmailProps

export default OtpCodeEmail
