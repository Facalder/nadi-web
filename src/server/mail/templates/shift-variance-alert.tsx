import {
  EmailButton,
  EmailCallout,
  EmailHeading,
  EmailKeyValuePanel,
  EmailParagraph
} from '../components/email-blocks'
import { EmailLayout } from '../components/email-layout'
import { formatEmailDateTime } from '../../../shared/email-theme'
import { formatIdr } from '../../../shared/format'

export type ShiftVarianceAlertEmailProps = {
  recipientName: string
  workspaceName: string
  cashierName: string
  closedAt: string
  openingCashIdr: number
  expectedCashIdr: number
  actualCashIdr: number
  varianceIdr: number
  notes?: string | null
  shiftUrl: string
  appUrl?: string
  logoUrl?: string
}

export function ShiftVarianceAlertEmail({
  recipientName = '',
  workspaceName = 'Toko Nadi',
  cashierName = 'Kasir',
  closedAt = '',
  openingCashIdr = 0,
  expectedCashIdr = 0,
  actualCashIdr = 0,
  varianceIdr = 0,
  notes,
  shiftUrl = '#',
  appUrl,
  logoUrl
}: ShiftVarianceAlertEmailProps) {
  const displayName = recipientName.trim() || 'Pemilik Toko'
  const isShort = varianceIdr < 0
  const formattedVariance = varianceIdr > 0 ? `+${formatIdr(varianceIdr)}` : formatIdr(varianceIdr)

  return (
    <EmailLayout
      preview={`Selisih kas shift ${cashierName}: ${formattedVariance}.`}
      workspaceName={workspaceName}
      appUrl={appUrl}
      logoUrl={logoUrl}
      footerNote="Peringatan ini dikirim saat penutupan shift kasir mencatat selisih kas tunai."
    >
      <EmailHeading>Selisih kas shift terdeteksi</EmailHeading>
      <EmailParagraph>Halo {displayName},</EmailParagraph>
      <EmailParagraph>
        Shift kasir yang ditutup oleh {cashierName} di {workspaceName} mencatat selisih antara kas
        sistem dan uang fisik di laci.
      </EmailParagraph>
      <EmailKeyValuePanel
        items={[
          { label: 'Kasir', value: cashierName },
          { label: 'Waktu tutup', value: formatEmailDateTime(closedAt) },
          { label: 'Modal awal', value: formatIdr(openingCashIdr), mono: true },
          { label: 'Ekspektasi sistem', value: formatIdr(expectedCashIdr), mono: true },
          { label: 'Kas fisik aktual', value: formatIdr(actualCashIdr), mono: true },
          { label: 'Selisih kas', value: formattedVariance, mono: true }
        ]}
      />
      <EmailCallout
        tone={isShort ? 'destructive' : 'warning'}
        title={isShort ? 'Kas fisik lebih kecil dari sistem' : 'Kas fisik lebih besar dari sistem'}
      >
        {notes ||
          'Periksa kembali catatan pengeluaran tunai kecil dan transaksi yang dibatalkan pada shift ini.'}
      </EmailCallout>
      <EmailButton href={shiftUrl}>Tinjau detail shift</EmailButton>
    </EmailLayout>
  )
}

ShiftVarianceAlertEmail.PreviewProps = {
  recipientName: 'Raka Pratama',
  workspaceName: 'Kopi Nadi Pusat',
  cashierName: 'Dina Kusuma',
  closedAt: '2026-12-23T22:05:00+07:00',
  openingCashIdr: 300000,
  expectedCashIdr: 1850000,
  actualCashIdr: 1795000,
  varianceIdr: -55000,
  notes: 'Pembelian es batu darurat belum sempat dicatat ke arus kas.',
  shiftUrl: 'https://nadi.app/dashboard?tab=shifts',
  appUrl: 'https://nadi.app'
} satisfies ShiftVarianceAlertEmailProps

export default ShiftVarianceAlertEmail
