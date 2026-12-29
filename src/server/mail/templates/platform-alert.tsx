import { EmailButton, EmailCallout, EmailHeading, EmailParagraph } from '../components/email-blocks'
import { EmailLayout } from '../components/email-layout'
import { formatEmailDateTime } from '../../../shared/email-theme'

export type PlatformAlertEmailProps = {
  name: string
  incidents: ReadonlyArray<{
    title: string
    summary: string
    action: string
    severity: 'info' | 'warning' | 'critical'
    openedAt: string
  }>
  hiddenCount: number
  monitoringUrl: string
  appUrl?: string
  logoUrl?: string
}

export function PlatformAlertEmail({
  name = '',
  incidents = [],
  hiddenCount = 0,
  monitoringUrl = '#',
  appUrl,
  logoUrl
}: PlatformAlertEmailProps) {
  const total = incidents.length + hiddenCount
  const heading =
    total === 1 ? 'Ada 1 masalah yang perlu kamu cek' : `Ada ${total} masalah yang perlu kamu cek`

  return (
    <EmailLayout
      preview={incidents[0]?.title ?? heading}
      appUrl={appUrl}
      logoUrl={logoUrl}
      footerNote="Email ini dikirim karena kamu admin Nadi Web dan belum membuka peringatan ini di dasbor."
    >
      <EmailHeading>{heading}</EmailHeading>
      <EmailParagraph>
        Halo {name.trim() || 'Admin'}, pengawasan otomatis menemukan masalah yang belum kamu buka di
        dasbor.
      </EmailParagraph>
      {incidents.map((incident, index) => (
        <EmailCallout
          key={index}
          tone={incident.severity === 'critical' ? 'destructive' : 'warning'}
          title={incident.title}
        >
          {incident.summary} Langkah pertama: {incident.action} Terdeteksi{' '}
          {formatEmailDateTime(incident.openedAt)}.
        </EmailCallout>
      ))}
      {hiddenCount > 0 ? (
        <EmailParagraph muted>{hiddenCount} masalah lain ada di halaman Pemantauan.</EmailParagraph>
      ) : null}
      <EmailButton href={monitoringUrl}>Buka Pemantauan</EmailButton>
      <EmailParagraph muted last>
        Email berhenti setelah kamu membuka peringatan ini di dasbor atau masalahnya selesai.
      </EmailParagraph>
    </EmailLayout>
  )
}

PlatformAlertEmail.PreviewProps = {
  name: 'Admin Nadi',
  incidents: [
    {
      title: 'Server gagal 52 kali dalam 15 menit',
      summary: 'Paling sering di /api/v1/pos/transactions dengan kode INTERNAL_ERROR.',
      action: 'Cocokkan waktunya dengan rilis terakhir, lalu periksa log server untuk kode ini.',
      severity: 'critical',
      openedAt: '2026-12-28T10:05:00+07:00'
    },
    {
      title: '32% transaksi Kopi Senja dibatalkan',
      summary: '16 dari 50 transaksi batal dalam 7 hari terakhir.',
      action: 'Minta pemilik memeriksa alasan pembatalan di riwayat transaksi.',
      severity: 'warning',
      openedAt: '2026-12-28T09:40:00+07:00'
    }
  ],
  hiddenCount: 0,
  monitoringUrl: 'https://nadi.app/dasbor/admin/pemantauan',
  appUrl: 'https://nadi.app'
} satisfies PlatformAlertEmailProps

export default PlatformAlertEmail
