import { EmailButton, EmailCallout, EmailHeading, EmailParagraph } from '../components/email-blocks'
import { EmailDataTable } from '../components/email-data'
import { EmailLayout } from '../components/email-layout'

export type LowStockItem = {
  name: string
  sku?: string | null
  stockQty: number
  minStockThreshold: number
  unit: string
}

export type LowStockAlertEmailProps = {
  recipientName: string
  workspaceName: string
  items: readonly LowStockItem[]
  catalogUrl: string
  preferencesUrl?: string
  appUrl?: string
  logoUrl?: string
}

export function LowStockAlertEmail({
  recipientName = '',
  workspaceName = 'Toko Nadi',
  items = [],
  catalogUrl = '#',
  preferencesUrl,
  appUrl,
  logoUrl
}: LowStockAlertEmailProps) {
  const displayName = recipientName.trim() || 'Pemilik Toko'
  const outOfStockCount = items.filter((item) => item.stockQty <= 0).length
  const rows = items
    .slice(0, 12)
    .map((item) => [
      item.sku ? `${item.name} (${item.sku})` : item.name,
      `${item.stockQty} ${item.unit}`,
      `${item.minStockThreshold} ${item.unit}`
    ])

  return (
    <EmailLayout
      preview={`${items.length} produk di ${workspaceName} mendekati atau habis stok.`}
      workspaceName={workspaceName}
      appUrl={appUrl}
      logoUrl={logoUrl}
      preferencesUrl={preferencesUrl}
      footerNote="Notifikasi stok dikirim berdasarkan batas minimum produk di katalog toko kamu."
    >
      <EmailHeading>{items.length} produk perlu restock segera</EmailHeading>
      <EmailParagraph>Halo {displayName},</EmailParagraph>
      <EmailParagraph>
        Pemeriksaan stok di {workspaceName} menemukan {items.length} produk yang sudah menyentuh
        atau melewati batas minimum stok.
      </EmailParagraph>
      {outOfStockCount > 0 ? (
        <EmailCallout tone="destructive" title={`${outOfStockCount} produk sudah habis`}>
          Segera buat pesanan pembelian (PO) atau perbarui stok masuk agar transaksi kasir tidak
          terganggu.
        </EmailCallout>
      ) : (
        <EmailCallout tone="warning" title="Stok menipis">
          Tinjau daftar di bawah ini sebelum stok habis pada jam sibuk toko.
        </EmailCallout>
      )}
      <EmailDataTable
        caption={`Daftar produk stok menipis di ${workspaceName}`}
        columns={[
          { header: 'Produk', align: 'left' },
          { header: 'Sisa stok', align: 'right', mono: true },
          { header: 'Batas min.', align: 'right', mono: true }
        ]}
        rows={rows}
      />
      {items.length > 12 ? (
        <EmailParagraph muted>
          Menampilkan 12 dari {items.length} produk. Lihat daftar lengkap di katalog dashboard.
        </EmailParagraph>
      ) : null}
      <EmailButton href={catalogUrl}>Tinjau stok di katalog</EmailButton>
    </EmailLayout>
  )
}

LowStockAlertEmail.PreviewProps = {
  recipientName: 'Raka Pratama',
  workspaceName: 'Kopi Nadi Pusat',
  items: [
    {
      name: 'Biji Kopi Arabika Gayo',
      sku: 'BHN-001',
      stockQty: 0,
      minStockThreshold: 5,
      unit: 'kg'
    },
    {
      name: 'Susu Fresh Milk 1L',
      sku: 'BHN-004',
      stockQty: 3,
      minStockThreshold: 12,
      unit: 'liter'
    },
    { name: 'Cup Dingin 16oz', sku: 'PKG-002', stockQty: 40, minStockThreshold: 100, unit: 'pcs' }
  ],
  catalogUrl: 'https://nadi.app/dashboard?tab=catalog',
  preferencesUrl: 'https://nadi.app/dashboard?tab=settings',
  appUrl: 'https://nadi.app'
} satisfies LowStockAlertEmailProps

export default LowStockAlertEmail
