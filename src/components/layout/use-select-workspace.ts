'use client'

import { useQueryClient } from '@tanstack/react-query'
import { usePathname, useRouter } from 'next/navigation'
import { toast } from '@/lib/toast'
import { useSwitchWorkspaceMutation, type WorkspaceSummaryDto } from '@/features/auth'
import { showApiErrorToast } from '@/lib/api-feedback'
import { buildDashboardPath, parseDashboardPath, resolveWorkspaceRoleSlug } from '@/shared/routes'

export function useSelectWorkspace(activeWorkspaceId: string | undefined) {
  const queryClient = useQueryClient()
  const router = useRouter()
  const pathname = usePathname()
  const switchMutation = useSwitchWorkspaceMutation()

  async function selectWorkspace(workspace: WorkspaceSummaryDto) {
    if (workspace.workspaceId === activeWorkspaceId || switchMutation.isPending) return
    try {
      await switchMutation.mutateAsync(workspace.workspaceId)
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: ['chat'] }),
        queryClient.invalidateQueries({ queryKey: ['approvals'] }),
        queryClient.invalidateQueries({ queryKey: ['overview'] }),
        queryClient.invalidateQueries({ queryKey: ['governance'] }),
        queryClient.invalidateQueries({ queryKey: ['notifications'] })
      ])
      toast.success(`Berpindah ke ${workspace.name}`)
      const nextRoleSlug = resolveWorkspaceRoleSlug(workspace)
      const parsed = parseDashboardPath(pathname)
      if (nextRoleSlug) {
        const nextPath = parsed.isAdmin
          ? buildDashboardPath(nextRoleSlug)
          : buildDashboardPath(nextRoleSlug, parsed.subpath)
        if (nextPath !== pathname) router.replace(nextPath)
      }
      router.refresh()
    } catch (error) {
      showApiErrorToast(error)
    }
  }

  return { selectWorkspace, isSwitching: switchMutation.isPending }
}
