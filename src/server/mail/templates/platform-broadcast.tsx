import { EmailButton, EmailHeading, EmailParagraph } from '../components/email-blocks'
import { EmailLayout } from '../components/email-layout'

export type PlatformBroadcastEmailProps = {
  heading: string
  message: string
  actionUrl: string
  preferencesUrl?: string
  appUrl?: string
  logoUrl?: string
}

export function PlatformBroadcastEmail({
  heading = '',
  message = '',
  actionUrl = '#',
  preferencesUrl,
  appUrl,
  logoUrl
}: PlatformBroadcastEmailProps) {
  const paragraphs = message
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)

  return (
    <EmailLayout
      preview={paragraphs[0]?.slice(0, 140) ?? heading}
      appUrl={appUrl}
      logoUrl={logoUrl}
      preferencesUrl={preferencesUrl}
      footerNote="Kamu menerima email ini karena terdaftar sebagai pemilik toko di Nadi Web."
    >
      <EmailHeading>{heading}</EmailHeading>
      <EmailParagraph>Halo Pemilik Toko,</EmailParagraph>
      {paragraphs.map((paragraph, index) => (
        <EmailParagraph key={index}>
          <span style={{ whiteSpace: 'pre-line' }}>{paragraph}</span>
        </EmailParagraph>
      ))}
      <EmailButton href={actionUrl}>Buka Nadi Web</EmailButton>
    </EmailLayout>
  )
}

PlatformBroadcastEmail.PreviewProps = {
  heading: 'Pemeliharaan Nadi Web pada Selasa malam',
  message:
    'Kami akan memperbarui sistem pada Selasa, 29 Desember 2026 pukul 23.00 sampai 23.30 WIB.\n\nSelama waktu itu kasir belum bisa menyimpan transaksi. Data tokomu tetap aman.',
  actionUrl: 'https://nadi.app/dasbor',
  appUrl: 'https://nadi.app'
} satisfies PlatformBroadcastEmailProps

export default PlatformBroadcastEmail
