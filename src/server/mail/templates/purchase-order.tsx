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
    title: 'Pesanan pembelian diterbitkan',
    statusLabel: 'Diterbitkan',
    tone: 'info',
    intro: 'Pesanan pembelian berikut telah resmi diterbitkan dan menunggu pengiriman pemasok.'
  },
  received: {
    title: 'Barang pesanan telah diterima',
    statusLabel: 'Diterima',
    tone: 'success',
    intro: 'Seluruh item pesanan pembelian berikut sudah dicatat masuk ke stok katalog toko.'
  },
  cancelled: {
    title: 'Pesanan pembelian dibatalkan',
    statusLabel: 'Dibatalkan',
    tone: 'destructive',
    intro: 'Pesanan pembelian berikut telah dibatalkan dan tidak akan memengaruhi stok toko.'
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
    { label: 'Nomor PO', value: poNumber, mono: true },
    { label: 'Pemasok', value: supplierName },
    { label: 'Status', value: copy.statusLabel },
    ...(expectedAt ? [{ label: 'Perkiraan tiba', value: formatEmailDateTime(expectedAt) }] : []),
    { label: 'Total pesanan', value: formatIdr(totalIdr), mono: true }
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
        caption={`Rincian barang untuk ${poNumber}`}
        columns={[
          { header: 'Barang', align: 'left' },
          { header: 'Jumlah', align: 'right', mono: true },
          { header: 'Subtotal', align: 'right', mono: true }
        ]}
        rows={rows}
      />
      {notes ? (
        <EmailCallout tone={copy.tone} title="Catatan pesanan">
          {notes}
        </EmailCallout>
      ) : null}
      <EmailButton href={actionUrl}>Buka rincian PO</EmailButton>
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
