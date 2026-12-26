'use client'

import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import { PageHeader, PageHeaderLink } from '@/components/layout/page-header'
import { useAuthMeQuery } from '@/features/auth'
import { hasPermission } from '@/shared/permissions'

export function ApprovalsPageHeader({
  title,
  description
}: {
  title: string
  description: string
}) {
  const permissions = useAuthMeQuery(true).data?.activeWorkspace?.effectivePermissions ?? []
  const routes = useDashboardRoutes()

  return (
    <PageHeader
      title={title}
      description={description}
      actions={
        hasPermission(permissions, 'ai:read') && (
          <PageHeaderLink href={routes.SETTINGS_ASSISTANT} variant="outline">
            Aturan Asisten
          </PageHeaderLink>
        )
      }
    />
  )
}
