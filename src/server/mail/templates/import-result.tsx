import {
  EmailButton,
  EmailCallout,
  EmailHeading,
  EmailKeyValuePanel,
  EmailParagraph
} from '../components/email-blocks'
import { EmailDataTable } from '../components/email-data'
import { EmailLayout } from '../components/email-layout'

export type ImportRowError = {
  row: number
  message: string
}

export type ImportResultEmailProps = {
  recipientName: string
  workspaceName: string
  fileName: string
  importType: 'transactions' | 'products' | 'customers' | 'expenses'
  status: 'committed' | 'failed'
  successRows: number
  failedRows: number
  rowErrors?: readonly ImportRowError[]
  actionUrl: string
  appUrl?: string
  logoUrl?: string
}

const IMPORT_TYPE_LABELS: Record<ImportResultEmailProps['importType'], string> = {
  transactions: 'Transaksi penjualan',
  products: 'Katalog produk',
  customers: 'Data pelanggan',
  expenses: 'Pengeluaran kas'
}

export function ImportResultEmail({
  recipientName = '',
  workspaceName = 'Toko Nadi',
  fileName = '',
  importType = 'transactions',
  status = 'committed',
  successRows = 0,
  failedRows = 0,
  rowErrors = [],
  actionUrl = '#',
  appUrl,
  logoUrl
}: ImportResultEmailProps) {
  const displayName = recipientName.trim() || 'Pemilik Toko'
  const isSuccess = status === 'committed'

  return (
    <EmailLayout
      preview={
        isSuccess
          ? `Impor ${fileName} selesai (${successRows} baris masuk).`
          : `Impor ${fileName} perlu diperbaiki (${failedRows} baris bermasalah).`
      }
      workspaceName={workspaceName}
      appUrl={appUrl}
      logoUrl={logoUrl}
      footerNote="Pesan ini dikirim otomatis setelah pemrosesan berkas CSV atau Excel di Nadi Web."
    >
      <EmailHeading>
        {isSuccess ? 'Impor data selesai' : 'Impor data perlu diperbaiki'}
      </EmailHeading>
      <EmailParagraph>Halo {displayName},</EmailParagraph>
      <EmailParagraph>
        {isSuccess
          ? `Berkas ${fileName} telah berhasil diproses dan dimasukkan ke ${workspaceName}.`
          : `Validasi berkas ${fileName} menemukan beberapa baris yang belum sesuai format sehingga belum dimasukkan ke ${workspaceName}.`}
      </EmailParagraph>
      <EmailKeyValuePanel
        items={[
          { label: 'Nama berkas', value: fileName, mono: true },
          { label: 'Jenis data', value: IMPORT_TYPE_LABELS[importType] },
          { label: 'Baris berhasil', value: `${successRows} baris`, mono: true },
          { label: 'Baris gagal', value: `${failedRows} baris`, mono: true }
        ]}
      />
      {!isSuccess && rowErrors.length > 0 ? (
        <EmailDataTable
          caption="Cuplikan kesalahan baris impor"
          columns={[
            { header: 'Baris', align: 'left', mono: true },
            { header: 'Keterangan', align: 'left' }
          ]}
          rows={rowErrors.slice(0, 6).map((err) => [String(err.row), err.message])}
        />
      ) : null}
      <EmailCallout
        tone={isSuccess ? 'success' : 'warning'}
        title={isSuccess ? 'Prakiraan sedang diperbarui' : 'Langkah perbaikan'}
      >
        {isSuccess
          ? 'Data baru akan dipakai otomatis pada pemindaian operasional dan prakiraan berikutnya.'
          : 'Perbaiki baris yang tercantum di berkas sumber lalu unggah ulang dari halaman Impor.'}
      </EmailCallout>
      <EmailButton href={actionUrl}>
        {isSuccess ? 'Lihat riwayat impor' : 'Perbaiki dan unggah ulang'}
      </EmailButton>
    </EmailLayout>
  )
}

ImportResultEmail.PreviewProps = {
  recipientName: 'Raka Pratama',
  workspaceName: 'Kopi Nadi Pusat',
  fileName: 'penjualan-desember-2026.xlsx',
  importType: 'transactions',
  status: 'failed',
  successRows: 118,
  failedRows: 3,
  rowErrors: [
    { row: 14, message: 'Produk "Es Kopi Pandan" belum terdaftar di katalog toko.' },
    { row: 47, message: 'Format tanggal tidak valid (gunakan YYYY-MM-DD).' },
    { row: 92, message: 'Jumlah barang harus lebih besar dari 0.' }
  ],
  actionUrl: 'https://nadi.app/dashboard?tab=imports',
  appUrl: 'https://nadi.app'
} satisfies ImportResultEmailProps

export default ImportResultEmail
