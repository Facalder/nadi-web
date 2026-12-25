'use client'

import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { useSwitchWorkspaceMutation, type WorkspaceSummaryDto } from '@/features/auth'
import { showApiErrorToast } from '@/lib/api-feedback'

export function useSelectWorkspace(activeWorkspaceId: string | undefined) {
  const router = useRouter()
  const switchMutation = useSwitchWorkspaceMutation()

  async function selectWorkspace(workspace: WorkspaceSummaryDto) {
    if (workspace.workspaceId === activeWorkspaceId || switchMutation.isPending) return
    try {
      await switchMutation.mutateAsync(workspace.workspaceId)
      toast.success(`Berpindah ke ${workspace.name}`)
      router.refresh()
    } catch (error) {
      showApiErrorToast(error)
    }
  }

  return { selectWorkspace, isSwitching: switchMutation.isPending }
}
