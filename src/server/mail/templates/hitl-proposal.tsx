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

export type HitlProposalEmailProps = {
  recipientName: string
  workspaceName: string
  proposalTitle: string
  actionTypeLabel: string
  riskTier: 1 | 2
  rationaleSummary: string
  estimatedImpactIdr: number
  expiresAt: string
  reviewUrl: string
  preferencesUrl?: string
  appUrl?: string
  logoUrl?: string
}

export function HitlProposalEmail({
  recipientName = '',
  workspaceName = 'Toko Nadi',
  proposalTitle = '',
  actionTypeLabel = 'Tindakan',
  riskTier = 2,
  rationaleSummary = '',
  estimatedImpactIdr = 0,
  expiresAt = '',
  reviewUrl = '#',
  preferencesUrl,
  appUrl,
  logoUrl
}: HitlProposalEmailProps) {
  const displayName = recipientName.trim() || 'Pemilik Toko'
  const isHighRisk = riskTier === 2

  return (
    <EmailLayout
      preview={`Menunggu persetujuan: ${proposalTitle}`}
      workspaceName={workspaceName}
      appUrl={appUrl}
      logoUrl={logoUrl}
      preferencesUrl={preferencesUrl}
      footerNote="Tidak ada perubahan yang dijalankan sebelum kamu menyetujuinya di dashboard."
    >
      <EmailHeading>Usulan tindakan menunggu persetujuan</EmailHeading>
      <EmailParagraph>Halo {displayName},</EmailParagraph>
      <EmailParagraph>
        Pemindaian operasional {workspaceName} menyiapkan usulan baru yang memerlukan keputusan
        kamu: <strong>{proposalTitle}</strong>.
      </EmailParagraph>
      <EmailKeyValuePanel
        items={[
          { label: 'Jenis tindakan', value: actionTypeLabel },
          { label: 'Tingkat risiko', value: isHighRisk ? 'Tier 2 (Wajib tinjauan)' : 'Tier 1' },
          { label: 'Estimasi nilai', value: formatIdr(estimatedImpactIdr), mono: true },
          { label: 'Kedaluwarsa pada', value: formatEmailDateTime(expiresAt) }
        ]}
      />
      <EmailCallout tone={isHighRisk ? 'warning' : 'info'} title="Alasan usulan">
        {rationaleSummary}
      </EmailCallout>
      <EmailButton href={reviewUrl}>Tinjau dan putuskan</EmailButton>
      <EmailParagraph muted last>
        Kamu bisa menyetujui, mengubah isi usulan, atau menolaknya langsung dari dashboard.
      </EmailParagraph>
    </EmailLayout>
  )
}

HitlProposalEmail.PreviewProps = {
  recipientName: 'Raka Pratama',
  workspaceName: 'Kopi Nadi Pusat',
  proposalTitle: 'Restock Biji Kopi Arabika Gayo sebanyak 10 kg',
  actionTypeLabel: 'Penerbitan PO',
  riskTier: 2,
  rationaleSummary:
    'Stok saat ini (0 kg) berada di bawah batas minimum (5 kg) dengan pemasok aktif tersedia.',
  estimatedImpactIdr: 1850000,
  expiresAt: '2026-12-27T00:45:00+07:00',
  reviewUrl: 'https://nadi.app/dashboard?tab=approvals',
  preferencesUrl: 'https://nadi.app/dashboard?tab=settings',
  appUrl: 'https://nadi.app'
} satisfies HitlProposalEmailProps

export default HitlProposalEmail
