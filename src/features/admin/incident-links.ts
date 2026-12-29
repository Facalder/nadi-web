import { ROUTES } from '@/shared/routes'

export function incidentHref(incidentId: string): string {
  return `${ROUTES.ADMIN_MONITORING}?masalah=${encodeURIComponent(incidentId)}`
}

export function storeSearchHref(query: string): string {
  return `${ROUTES.ADMIN_WORKSPACES}?q=${encodeURIComponent(query)}`
}
