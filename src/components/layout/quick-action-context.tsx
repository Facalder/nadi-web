'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode
} from 'react'

export type QuickOrderPrefill = {
  supplierId?: string
  productId?: string
  qtyOrdered?: number
  unitCostIdr?: number
}

export type QuickAction =
  | { kind: 'cashflow'; entryType?: 'expense' | 'other_income'; shiftId?: string | null }
  | { kind: 'stock-adjust'; productId?: string }
  | { kind: 'product-create' }
  | { kind: 'purchase-order'; prefill?: QuickOrderPrefill }
  | { kind: 'customer-create' }
  | { kind: 'shift-open' }
  | { kind: 'shift-close' }
  | { kind: 'approval-review'; proposalId?: string }

type QuickActionContextValue = {
  activeAction: QuickAction | null
  commandOpen: boolean
  openQuickAction: (action: QuickAction) => void
  closeQuickAction: () => void
  openCommandPalette: () => void
  setCommandOpen: (open: boolean) => void
}

const QuickActionContext = createContext<QuickActionContextValue | null>(null)

export function QuickActionProvider({
  enabled = true,
  children
}: {
  enabled?: boolean
  children: ReactNode
}) {
  const [activeAction, setActiveAction] = useState<QuickAction | null>(null)
  const [commandOpen, setCommandOpen] = useState(false)

  const openQuickAction = useCallback((action: QuickAction) => {
    setCommandOpen(false)
    setActiveAction(action)
  }, [])

  const closeQuickAction = useCallback(() => {
    setActiveAction(null)
  }, [])

  const openCommandPalette = useCallback(() => {
    setCommandOpen(true)
  }, [])

  useEffect(() => {
    if (!enabled) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.isComposing) return
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setCommandOpen((prev) => !prev)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [enabled])

  const value = useMemo(
    () => ({
      activeAction,
      commandOpen,
      openQuickAction,
      closeQuickAction,
      openCommandPalette,
      setCommandOpen
    }),
    [activeAction, commandOpen, openQuickAction, closeQuickAction, openCommandPalette]
  )

  return <QuickActionContext.Provider value={value}>{children}</QuickActionContext.Provider>
}

export function useQuickActions(): QuickActionContextValue {
  const ctx = useContext(QuickActionContext)
  if (!ctx) {
    return {
      activeAction: null,
      commandOpen: false,
      openQuickAction: () => {},
      closeQuickAction: () => {},
      openCommandPalette: () => {},
      setCommandOpen: () => {}
    }
  }
  return ctx
}
