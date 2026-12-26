'use client'

import { toast as toastManager } from '@/components/ui/toast'

export type ToastKind = 'default' | 'success' | 'error' | 'info' | 'warning'

type ToastActionOption = {
  label: string
  onClick: () => void
}

export type ToastOptions = {
  description?: string
  duration?: number
  action?: ToastActionOption
  category?: string
  categoryLabel?: string
}

type ToastGroupEntry = {
  toastId: string
  count: number
  type: ToastKind
  label: string
  titles: string[]
}

const KIND_PRIORITY: Record<ToastKind, number> = {
  default: 0,
  success: 1,
  info: 2,
  warning: 3,
  error: 4
}

const activeGroups = new Map<string, ToastGroupEntry>()

function mergeKind(current: ToastKind, incoming: ToastKind): ToastKind {
  return KIND_PRIORITY[incoming] >= KIND_PRIORITY[current] ? incoming : current
}

function formatGroupDescription(titles: readonly string[], latestDescription?: string): string {
  const recent = titles.slice(-3).join(' • ')
  if (titles.length <= 2 && latestDescription) {
    return `${recent}: ${latestDescription}`.slice(0, 180)
  }
  return recent.slice(0, 180)
}

function buildActionProps(action: ToastActionOption | undefined, getToastId: () => string) {
  if (!action) return undefined
  return {
    children: action.label,
    onClick: () => {
      action.onClick()
      const id = getToastId()
      if (id) toastManager.close(id)
    }
  }
}

function emitToast(type: ToastKind, title: string, options?: ToastOptions): string {
  const category = options?.category?.trim()
  if (category) {
    const existing = activeGroups.get(category)
    if (existing) {
      existing.count += 1
      existing.type = mergeKind(existing.type, type)
      if (!existing.titles.includes(title)) {
        existing.titles.push(title)
      }
      toastManager.update(existing.toastId, {
        type: existing.type === 'default' ? undefined : existing.type,
        title: `${existing.label} (${existing.count})`,
        description: formatGroupDescription(existing.titles, options?.description),
        timeout: options?.duration,
        actionProps: buildActionProps(options?.action, () => existing.toastId)
      })
      return existing.toastId
    }
  }

  let toastId = ''
  toastId = toastManager.add({
    type: type === 'default' ? undefined : type,
    title,
    description: options?.description,
    timeout: options?.duration,
    onClose: category
      ? () => {
          const current = activeGroups.get(category)
          if (current?.toastId === toastId) {
            activeGroups.delete(category)
          }
        }
      : undefined,
    actionProps: buildActionProps(options?.action, () => toastId)
  })

  if (category) {
    activeGroups.set(category, {
      toastId,
      count: 1,
      type,
      label: options?.categoryLabel?.trim() || title,
      titles: [title]
    })
  }
  return toastId
}

export function resetToastGroupsForTest(): void {
  activeGroups.clear()
}

export const toast = Object.assign(
  (title: string, options?: ToastOptions) => emitToast('default', title, options),
  {
    success: (title: string, options?: ToastOptions) => emitToast('success', title, options),
    error: (title: string, options?: ToastOptions) => emitToast('error', title, options),
    info: (title: string, options?: ToastOptions) => emitToast('info', title, options),
    warning: (title: string, options?: ToastOptions) => emitToast('warning', title, options),
    dismiss: (id?: string) => {
      if (!id) return
      for (const [category, entry] of activeGroups.entries()) {
        if (entry.toastId === id) activeGroups.delete(category)
      }
      toastManager.close(id)
    },
    dismissCategory: (category: string) => {
      const entry = activeGroups.get(category)
      if (!entry) return
      activeGroups.delete(category)
      toastManager.close(entry.toastId)
    }
  }
)
