import {
  EmailButton,
  EmailCallout,
  EmailHeading,
  EmailParagraph,
  EmailSectionTitle
} from '../components/email-blocks'
import { EmailMetricRow } from '../components/email-data'
import { EmailLayout } from '../components/email-layout'
import { EMAIL_COLORS, EMAIL_FONTS } from '../../../shared/email-theme'
import { formatIdr } from '../../../shared/format'

export type PeriodicDigestEmailProps = {
  recipientName: string
  workspaceName: string
  period: 'daily' | 'weekly' | 'monthly' | 'yearly'
  periodLabel: string
  healthStatus: 'healthy' | 'attention' | 'critical'
  netRevenueIdr: number
  expenseIdr: number
  transactionCount: number
  lowStockCount: number
  pendingProposalsCount: number
  highlights: readonly string[]
  dashboardUrl: string
  preferencesUrl?: string
  appUrl?: string
  logoUrl?: string
}

const PERIOD_TITLES: Record<PeriodicDigestEmailProps['period'], string> = {
  daily: 'Ringkasan harian',
  weekly: 'Ringkasan mingguan',
  monthly: 'Ringkasan bulanan',
  yearly: 'Ringkasan tahunan'
}

const HEALTH_META: Record<
  PeriodicDigestEmailProps['healthStatus'],
  { label: string; tone: 'success' | 'warning' | 'destructive' }
> = {
  healthy: { label: 'Operasional stabil', tone: 'success' },
  attention: { label: 'Perlu perhatian', tone: 'warning' },
  critical: { label: 'Perlu tindakan segera', tone: 'destructive' }
}

export function PeriodicDigestEmail({
  recipientName = '',
  workspaceName = 'Toko Nadi',
  period = 'weekly',
  periodLabel = '',
  healthStatus = 'healthy',
  netRevenueIdr = 0,
  expenseIdr = 0,
  transactionCount = 0,
  lowStockCount = 0,
  pendingProposalsCount = 0,
  highlights = [],
  dashboardUrl = '#',
  preferencesUrl,
  appUrl,
  logoUrl
}: PeriodicDigestEmailProps) {
  const displayName = recipientName.trim() || 'Pemilik Toko'
  const health = HEALTH_META[healthStatus]

  return (
    <EmailLayout
      preview={`${PERIOD_TITLES[period]} ${workspaceName}: omzet ${formatIdr(netRevenueIdr)}.`}
      workspaceName={workspaceName}
      appUrl={appUrl}
      logoUrl={logoUrl}
      preferencesUrl={preferencesUrl}
      footerNote="Ringkasan ini disusun otomatis dari catatan kasir, stok, dan arus kas toko kamu."
    >
      <EmailHeading>{PERIOD_TITLES[period]}</EmailHeading>
      <EmailParagraph>
        Halo {displayName}, berikut ringkasan performa {workspaceName} untuk periode {periodLabel}.
      </EmailParagraph>
      <EmailCallout tone={health.tone} title={`Status toko: ${health.label}`}>
        {pendingProposalsCount > 0
          ? `${pendingProposalsCount} usulan tindakan menunggu tinjauan kamu dan ${lowStockCount} produk berada di batas stok minimum.`
          : lowStockCount > 0
            ? `${lowStockCount} produk perlu diperhatikan stoknya agar penjualan tetap lancar.`
            : 'Tidak ada kendala stok mendesak atau usulan tertunda pada periode ini.'}
      </EmailCallout>
      <EmailMetricRow
        items={[
          {
            label: 'Omzet bersih',
            value: formatIdr(netRevenueIdr),
            note: `${transactionCount} transaksi`
          },
          {
            label: 'Pengeluaran',
            value: formatIdr(expenseIdr),
            note: `${lowStockCount} stok menipis`
          }
        ]}
      />
      {highlights.length > 0 ? (
        <>
          <EmailSectionTitle>Catatan utama</EmailSectionTitle>
          <ul
            className="nadi-muted"
            style={{
              margin: '0 0 18px 0',
              paddingLeft: '20px',
              fontFamily: EMAIL_FONTS.sans,
              fontSize: '14px',
              lineHeight: '22px',
              color: EMAIL_COLORS.light.muted
            }}
          >
            {highlights.slice(0, 5).map((item, index) => (
              <li key={`highlight-${index}`} style={{ marginBottom: '6px' }}>
                {item}
              </li>
            ))}
          </ul>
        </>
      ) : null}
      <EmailButton href={dashboardUrl}>Buka laporan lengkap</EmailButton>
    </EmailLayout>
  )
}

PeriodicDigestEmail.PreviewProps = {
  recipientName: 'Raka Pratama',
  workspaceName: 'Kopi Nadi Pusat',
  period: 'weekly',
  periodLabel: '17 Des - 23 Des 2026',
  healthStatus: 'attention',
  netRevenueIdr: 14820000,
  expenseIdr: 4950000,
  transactionCount: 312,
  lowStockCount: 3,
  pendingProposalsCount: 2,
  highlights: [
    'Penjualan akhir pekan meningkat terutama pada kategori minuman dingin.',
    'Tiga bahan baku utama mendekati batas stok minimum dan disarankan restock sebelum Jumat.'
  ],
  dashboardUrl: 'https://nadi.app/dashboard',
  preferencesUrl: 'https://nadi.app/dashboard?tab=settings',
  appUrl: 'https://nadi.app'
} satisfies PeriodicDigestEmailProps

export default PeriodicDigestEmail
