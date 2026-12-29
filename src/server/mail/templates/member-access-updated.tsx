import {
  EmailButton,
  EmailCallout,
  EmailHeading,
  EmailKeyValuePanel,
  EmailParagraph
} from '../components/email-blocks'
import { EmailLayout } from '../components/email-layout'
import { getPublicEnv } from '../../../shared/env'
import { formatEmailDateTime } from '../../../shared/email-theme'

export type MemberAccessUpdatedEmailProps = {
  memberName: string
  workspaceName: string
  changeType: 'role_changed' | 'deactivated' | 'reactivated' | 'removed'
  previousRoleName?: string | null
  nextRoleName?: string | null
  updatedByName: string
  updatedAt: string
  loginUrl: string
  appUrl?: string
  logoUrl?: string
}

const CHANGE_COPY: Record<
  MemberAccessUpdatedEmailProps['changeType'],
  {
    title: string
    preview: string
    body: string
    tone: 'info' | 'warning' | 'destructive' | 'success'
    calloutTitle: string
    calloutBody: string
  }
> = {
  role_changed: {
    title: 'Peran akun kamu diperbarui',
    preview: 'Peran akses toko kamu di Nadi Web telah diubah.',
    body: 'Hak akses kamu di toko berikut telah disesuaikan oleh pemilik atau manajer toko.',
    tone: 'info',
    calloutTitle: 'Akses berlaku langsung',
    calloutBody: 'Muat ulang halaman dashboard jika menu yang tampil belum mengikuti peran baru.'
  },
  deactivated: {
    title: 'Akses toko dinonaktifkan sementara',
    preview: 'Akses kamu ke toko di Nadi Web sedang dinonaktifkan.',
    body: 'Untuk sementara kamu tidak dapat membuka data atau mencatat transaksi di toko berikut.',
    tone: 'warning',
    calloutTitle: 'Perlu akses kembali?',
    calloutBody: 'Hubungi pemilik toko untuk mengaktifkan kembali keanggotaan kamu.'
  },
  reactivated: {
    title: 'Akses toko diaktifkan kembali',
    preview: 'Akses kamu ke toko di Nadi Web sudah aktif kembali.',
    body: 'Keanggotaan kamu telah dipulihkan sehingga kamu bisa kembali bekerja seperti biasa.',
    tone: 'success',
    calloutTitle: 'Siap digunakan',
    calloutBody: 'Masuk memakai akun yang sama untuk langsung mengakses toko.'
  },
  removed: {
    title: 'Akses kamu dari toko dicabut',
    preview: 'Keanggotaan kamu di toko Nadi Web telah berakhir.',
    body: 'Akun kamu sudah tidak terhubung ke toko berikut dan sesi aktif terkait telah diakhiri.',
    tone: 'destructive',
    calloutTitle: 'Ada kesalahan pencabutan akses?',
    calloutBody: `Hubungi pemilik toko karena data keanggotaan masih tersimpan di Sampah selama ${getPublicEnv().NEXT_PUBLIC_TRASH_RETENTION_DAYS} hari.`
  }
}

export function MemberAccessUpdatedEmail({
  memberName = '',
  workspaceName = 'Toko Nadi',
  changeType = 'role_changed',
  previousRoleName,
  nextRoleName,
  updatedByName = 'Pemilik Toko',
  updatedAt = '',
  loginUrl = '#',
  appUrl,
  logoUrl
}: MemberAccessUpdatedEmailProps) {
  const displayName = memberName.trim() || 'Rekan Tim'
  const copy = CHANGE_COPY[changeType]
  const showButton = changeType === 'role_changed' || changeType === 'reactivated'
  const details = [
    { label: 'Toko', value: workspaceName },
    ...(previousRoleName ? [{ label: 'Peran sebelumnya', value: previousRoleName }] : []),
    ...(nextRoleName ? [{ label: 'Peran saat ini', value: nextRoleName }] : []),
    { label: 'Diperbarui oleh', value: updatedByName },
    { label: 'Waktu perubahan', value: formatEmailDateTime(updatedAt) }
  ]

  return (
    <EmailLayout
      preview={`${copy.preview} (${workspaceName})`}
      workspaceName={workspaceName}
      appUrl={appUrl}
      logoUrl={logoUrl}
      footerNote="Pesan ini dikirim otomatis setiap kali hak akses anggota toko berubah."
    >
      <EmailHeading>{copy.title}</EmailHeading>
      <EmailParagraph>Halo {displayName},</EmailParagraph>
      <EmailParagraph>{copy.body}</EmailParagraph>
      <EmailKeyValuePanel items={details} />
      {showButton ? <EmailButton href={loginUrl}>Buka Nadi Web</EmailButton> : null}
      <EmailCallout tone={copy.tone} title={copy.calloutTitle}>
        {copy.calloutBody}
      </EmailCallout>
    </EmailLayout>
  )
}

MemberAccessUpdatedEmail.PreviewProps = {
  memberName: 'Dina Kusuma',
  workspaceName: 'Kopi Nadi Pusat',
  changeType: 'role_changed',
  previousRoleName: 'Kasir',
  nextRoleName: 'Manajer',
  updatedByName: 'Raka Pratama',
  updatedAt: '2026-12-24T00:45:00+07:00',
  loginUrl: 'https://nadi.app/login',
  appUrl: 'https://nadi.app'
} satisfies MemberAccessUpdatedEmailProps

export default MemberAccessUpdatedEmail
