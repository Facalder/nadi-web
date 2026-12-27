'use client'

import { useState } from 'react'
import type { PosTransactionResult } from '../types'

export type PosMobileTab = 'catalog' | 'cart'

export function usePosOverlays() {
  const [openShiftModal, setOpenShiftModal] = useState(false)
  const [closeShiftModal, setCloseShiftModal] = useState(false)
  const [paymentModalOpen, setPaymentModalOpen] = useState(false)
  const [heldSheetOpen, setHeldSheetOpen] = useState(false)
  const [historySheetOpen, setHistorySheetOpen] = useState(false)
  const [receipt, setReceipt] = useState<PosTransactionResult | null>(null)
  const [newSaleId, setNewSaleId] = useState<string | null>(null)
  const [mobileTab, setMobileTab] = useState<PosMobileTab>('catalog')

  function completeSale(result: PosTransactionResult) {
    setPaymentModalOpen(false)
    setNewSaleId(result.id)
    setReceipt(result)
  }

  function closeReceipt() {
    if (receipt && receipt.id === newSaleId) {
      setNewSaleId(null)
      setMobileTab('catalog')
    }
    setReceipt(null)
  }

  return {
    openShiftModal,
    setOpenShiftModal,
    closeShiftModal,
    setCloseShiftModal,
    paymentModalOpen,
    setPaymentModalOpen,
    heldSheetOpen,
    setHeldSheetOpen,
    historySheetOpen,
    setHistorySheetOpen,
    receipt,
    setReceipt,
    isNewSale: receipt !== null && receipt.id === newSaleId,
    completeSale,
    closeReceipt,
    mobileTab,
    setMobileTab
  }
}

export type PosOverlayState = ReturnType<typeof usePosOverlays>
