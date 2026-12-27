import {
  EmailButton,
  EmailCallout,
  EmailHeading,
  EmailKeyValuePanel,
  EmailParagraph
} from '../components/email-blocks'
import { EmailDataTable } from '../components/email-data'
import { EmailLayout } from '../components/email-layout'
import { formatEmailDateTime } from '../../../shared/email-theme'
import { formatIdr } from '../../../shared/format'

export type PurchaseOrderLineItem = {
  name: string
  qtyOrdered: number
  unit: string
  unitCostIdr: number
}

export type PurchaseOrderEmailProps = {
  recipientName: string
  workspaceName: string
  poNumber: string
  supplierName: string
  status: 'issued' | 'received' | 'cancelled'
  expectedAt?: string | null
  notes?: string | null
  items: readonly PurchaseOrderLineItem[]
  totalIdr: number
  actionUrl: string
  appUrl?: string
  logoUrl?: string
}

const PO_COPY: Record<
  PurchaseOrderEmailProps['status'],
  { title: string; statusLabel: string; tone: 'info' | 'success' | 'destructive'; intro: string }
> = {
  issued: {
    title: 'Belanja stok dikirim ke pemasok',
    statusLabel: 'Dikirim',
    tone: 'info',
    intro: 'Catatan belanja stok berikut sudah dikirim dan menunggu kiriman dari pemasok.'
  },
  received: {
    title: 'Stok belanja telah diterima',
    statusLabel: 'Diterima',
    tone: 'success',
    intro: 'Seluruh isi belanja stok berikut sudah dicatat masuk ke stok toko.'
  },
  cancelled: {
    title: 'Belanja stok dibatalkan',
    statusLabel: 'Dibatalkan',
    tone: 'destructive',
    intro: 'Catatan belanja stok berikut telah dibatalkan dan tidak memengaruhi stok toko.'
  }
}

export function PurchaseOrderEmail({
  recipientName = '',
  workspaceName = 'Toko Nadi',
  poNumber = '',
  supplierName = '',
  status = 'issued',
  expectedAt,
  notes,
  items = [],
  totalIdr = 0,
  actionUrl = '#',
  appUrl,
  logoUrl
}: PurchaseOrderEmailProps) {
  const displayName = recipientName.trim() || 'Mitra Nadi'
  const copy = PO_COPY[status]
  const details = [
    { label: 'Nomor belanja', value: poNumber, mono: true },
    { label: 'Pemasok', value: supplierName },
    { label: 'Status', value: copy.statusLabel },
    ...(expectedAt ? [{ label: 'Perkiraan tiba', value: formatEmailDateTime(expectedAt) }] : []),
    { label: 'Total belanja', value: formatIdr(totalIdr), mono: true }
  ]
  const rows = items
    .slice(0, 12)
    .map((item) => [
      item.name,
      `${item.qtyOrdered} ${item.unit}`,
      formatIdr(item.qtyOrdered * item.unitCostIdr)
    ])

  return (
    <EmailLayout
      preview={`${copy.title}: ${poNumber} (${formatIdr(totalIdr)}).`}
      workspaceName={workspaceName}
      appUrl={appUrl}
      logoUrl={logoUrl}
      footerNote="Dokumen operasional pesanan pembelian dari Nadi Web."
    >
      <EmailHeading>{copy.title}</EmailHeading>
      <EmailParagraph>Halo {displayName},</EmailParagraph>
      <EmailParagraph>{copy.intro}</EmailParagraph>
      <EmailKeyValuePanel items={details} />
      <EmailDataTable
        caption={`Rincian bahan untuk ${poNumber}`}
        columns={[
          { header: 'Bahan / Menu', align: 'left' },
          { header: 'Jumlah', align: 'right', mono: true },
          { header: 'Subtotal', align: 'right', mono: true }
        ]}
        rows={rows}
      />
      {notes ? (
        <EmailCallout tone={copy.tone} title="Catatan belanja">
          {notes}
        </EmailCallout>
      ) : null}
      <EmailButton href={actionUrl}>Buka rincian belanja stok</EmailButton>
    </EmailLayout>
  )
}

PurchaseOrderEmail.PreviewProps = {
  recipientName: 'Tim Gudang Nusantara',
  workspaceName: 'Kopi Nadi Pusat',
  poNumber: 'PO-20261224-01',
  supplierName: 'Roastery Nusantara',
  status: 'issued',
  expectedAt: '2026-12-26T10:00:00+07:00',
  notes: 'Mohon dikirim sebelum pukul 11.00 WIB saat toko belum ramai.',
  items: [
    { name: 'Biji Kopi Arabika Gayo', qtyOrdered: 10, unit: 'kg', unitCostIdr: 185000 },
    { name: 'Susu Fresh Milk 1L', qtyOrdered: 24, unit: 'liter', unitCostIdr: 22000 }
  ],
  totalIdr: 2378000,
  actionUrl: 'https://nadi.app/dashboard?tab=purchase-orders',
  appUrl: 'https://nadi.app'
} satisfies PurchaseOrderEmailProps

export default PurchaseOrderEmail
