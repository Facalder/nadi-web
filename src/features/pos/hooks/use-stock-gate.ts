'use client'

import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { showApiErrorToast } from '@/lib/api-feedback'
import type { StockShortage } from '@/shared/pos-stock'
import { checkPosStock } from '../api/pos.api'
import type { PosCheckoutPayload } from '../types'

const NO_SHORTAGES: readonly StockShortage[] = []

export function useStockGate(
  items: PosCheckoutPayload['items'],
  { onPassed, onShort }: { onPassed: () => void; onShort: () => void }
) {
  const check = useMutation({ mutationFn: checkPosStock })
  const signature = JSON.stringify(items.map((item) => [item.productId, item.qty, item.optionIds]))
  const [blocked, setBlocked] = useState<{ signature: string; shortages: StockShortage[] } | null>(
    null
  )

  async function requestPayment() {
    if (check.isPending) return
    try {
      const { shortages } = await check.mutateAsync(items)
      setBlocked({ signature, shortages })
      if (shortages.length === 0) onPassed()
      else onShort()
    } catch (error) {
      showApiErrorToast(error)
    }
  }

  return {
    requestPayment: () => void requestPayment(),
    checking: check.isPending,
    shortages: blocked?.signature === signature ? blocked.shortages : NO_SHORTAGES
  }
}
