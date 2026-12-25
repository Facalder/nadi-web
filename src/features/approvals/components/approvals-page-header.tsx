'use client'

import { PageHeader, PageHeaderLink } from '@/components/layout/page-header'
import { useAuthMeQuery } from '@/features/auth'
import { hasPermission } from '@/shared/permissions'
import { ROUTES } from '@/shared/routes'

export function ApprovalsPageHeader({
  title,
  description
}: {
  title: string
  description: string
}) {
  const permissions = useAuthMeQuery(true).data?.activeWorkspace?.effectivePermissions ?? []

  return (
    <PageHeader
      title={title}
      description={description}
      actions={
        hasPermission(permissions, 'ai:read') && (
          <PageHeaderLink href={ROUTES.SETTINGS_ASSISTANT} variant="outline">
            Aturan Asisten
          </PageHeaderLink>
        )
      }
    />
  )
}
