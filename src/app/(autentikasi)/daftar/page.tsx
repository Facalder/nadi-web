import type { Metadata } from 'next'
import { RegisterForm } from '@/features/auth/components/register-form'
import { ROUTES } from '@/shared/routes'
import { buildPageSocialMetadata, SITE_METADATA } from '@/shared/site-metadata'

const REGISTER_DESCRIPTION =
  'Buat akun Nadi Web baru untuk mulai mencatat penjualan kasir dan stok tokomu.'

export const metadata: Metadata = {
  title: 'Daftar',
  description: REGISTER_DESCRIPTION,
  alternates: { canonical: ROUTES.REGISTER },
  ...buildPageSocialMetadata({
    title: `Daftar | ${SITE_METADATA.name}`,
    description: REGISTER_DESCRIPTION,
    url: ROUTES.REGISTER
  })
}

export default function RegisterPage() {
  return <RegisterForm />
}
