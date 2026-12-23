import {
  EmailButton,
  EmailCallout,
  EmailHeading,
  EmailKeyValuePanel,
  EmailLinkFallback,
  EmailParagraph
} from '../components/email-blocks'
import { EmailLayout } from '../components/email-layout'

export type MemberProvisionedEmailProps = {
  memberName: string
  ownerName: string
  workspaceName: string
  roleName: string
  loginEmail: string
  employeeCode?: string | null
  jobTitle?: string | null
  loginUrl: string
  appUrl?: string
  logoUrl?: string
}

export function MemberProvisionedEmail({
  memberName = '',
  ownerName = 'Pemilik Toko',
  workspaceName = 'Toko Nadi',
  roleName = 'Kasir',
  loginEmail = '',
  employeeCode,
  jobTitle,
  loginUrl = '#',
  appUrl,
  logoUrl
}: MemberProvisionedEmailProps) {
  const displayName = memberName.trim() || 'Rekan Tim'
  const details = [
    { label: 'Toko', value: workspaceName },
    { label: 'Peran', value: roleName },
    ...(jobTitle ? [{ label: 'Jabatan', value: jobTitle }] : []),
    ...(employeeCode ? [{ label: 'Kode karyawan', value: employeeCode, mono: true }] : []),
    { label: 'Email masuk', value: loginEmail, mono: true }
  ]

  return (
    <EmailLayout
      preview={`Akun karyawan kamu di ${workspaceName} sudah dibuat.`}
      workspaceName={workspaceName}
      appUrl={appUrl}
      logoUrl={logoUrl}
      footerNote={`Abaikan pesan ini jika kamu tidak mengenal toko ${workspaceName} atau ${ownerName}.`}
    >
      <EmailHeading>Akun tim kamu sudah siap</EmailHeading>
      <EmailParagraph>Halo {displayName},</EmailParagraph>
      <EmailParagraph>
        {ownerName} telah menambahkan kamu sebagai anggota di {workspaceName}. Gunakan email di
        bawah ini bersama kata sandi sementara yang diberikan langsung oleh pemilik toko untuk
        masuk.
      </EmailParagraph>
      <EmailKeyValuePanel items={details} />
      <EmailButton href={loginUrl}>Masuk ke Nadi Web</EmailButton>
      <EmailLinkFallback url={loginUrl} />
      <EmailCallout tone="warning" title="Wajib ganti kata sandi pertama kali">
        Demi keamanan, kata sandi sementara tidak dikirim lewat email. Saat pertama kali masuk, kamu
        akan langsung diminta membuat kata sandi pribadi baru.
      </EmailCallout>
    </EmailLayout>
  )
}

MemberProvisionedEmail.PreviewProps = {
  memberName: 'Dina Kusuma',
  ownerName: 'Raka Pratama',
  workspaceName: 'Kopi Nadi Pusat',
  roleName: 'Kasir',
  loginEmail: 'dina@kopinadi.id',
  employeeCode: 'KSR-004',
  jobTitle: 'Kasir Shift Pagi',
  loginUrl: 'https://nadi.app/login',
  appUrl: 'https://nadi.app'
} satisfies MemberProvisionedEmailProps

export default MemberProvisionedEmail
