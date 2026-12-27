import {
  EmailButton,
  EmailCallout,
  EmailHeading,
  EmailKeyValuePanel,
  EmailParagraph
} from '../components/email-blocks'
import { EmailLayout } from '../components/email-layout'
import { formatEmailDateTime } from '../../../shared/email-theme'

export type AiKillSwitchEmailProps = {
  recipientName: string
  workspaceName: string
  state: 'activated' | 'deactivated'
  triggeredByName: string
  triggeredAt: string
  reason?: string | null
  haltedProposalsCount?: number
  governanceUrl: string
  appUrl?: string
  logoUrl?: string
}

export function AiKillSwitchEmail({
  recipientName = '',
  workspaceName = 'Toko Nadi',
  state = 'activated',
  triggeredByName = 'Pemilik Toko',
  triggeredAt = '',
  reason,
  haltedProposalsCount = 0,
  governanceUrl = '#',
  appUrl,
  logoUrl
}: AiKillSwitchEmailProps) {
  const displayName = recipientName.trim() || 'Pemilik Toko'
  const isActivated = state === 'activated'

  return (
    <EmailLayout
      preview={
        isActivated
          ? `Asisten dihentikan sementara untuk ${workspaceName}.`
          : `Asisten diaktifkan kembali untuk ${workspaceName}.`
      }
      workspaceName={workspaceName}
      appUrl={appUrl}
      logoUrl={logoUrl}
      footerNote="Pesan ini dikirim kepada pemilik dan pengelola aturan toko."
    >
      <EmailHeading>
        {isActivated ? 'Asisten toko dihentikan sementara' : 'Asisten toko dilanjutkan'}
      </EmailHeading>
      <EmailParagraph>Halo {displayName},</EmailParagraph>
      <EmailParagraph>
        {isActivated
          ? `${triggeredByName} menghentikan sementara asisten di ${workspaceName}. Pemeriksaan rutin dan saran otomatis berhenti sampai kamu mengaktifkannya kembali.`
          : `${triggeredByName} mengaktifkan kembali asisten di ${workspaceName}. Pemeriksaan rutin dan saran kembali berjalan sesuai aturan toko.`}
      </EmailParagraph>
      <EmailKeyValuePanel
        items={[
          { label: 'Status kebijakan', value: isActivated ? 'Dihentikan' : 'Aktif' },
          { label: 'Diubah oleh', value: triggeredByName },
          { label: 'Waktu tindakan', value: formatEmailDateTime(triggeredAt) },
          ...(isActivated
            ? [{ label: 'Usulan ditahan', value: `${haltedProposalsCount} usulan`, mono: true }]
            : [])
        ]}
      />
      {reason ? (
        <EmailCallout
          tone={isActivated ? 'destructive' : 'success'}
          title={isActivated ? 'Alasan penghentian' : 'Catatan pemulihan'}
        >
          {reason}
        </EmailCallout>
      ) : null}
      <EmailButton href={governanceUrl}>Buka pengaturan tata kelola</EmailButton>
    </EmailLayout>
  )
}

AiKillSwitchEmail.PreviewProps = {
  recipientName: 'Raka Pratama',
  workspaceName: 'Kopi Nadi Pusat',
  state: 'activated',
  triggeredByName: 'Raka Pratama',
  triggeredAt: '2026-12-24T00:45:00+07:00',
  reason: 'Menunggu pemeriksaan selisih stok sebelum saran belanja stok baru dibuat.',
  haltedProposalsCount: 2,
  governanceUrl: 'https://nadi.app/dashboard?tab=governance',
  appUrl: 'https://nadi.app'
} satisfies AiKillSwitchEmailProps

export default AiKillSwitchEmail
