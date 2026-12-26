import { describe, expect, it } from 'vitest'
import { findRejectedMenu, isStopRequest } from '@/features/chat/hooks/use-menu-alternatives'
import type { ChatMessage } from '@/features/chat/types'

const now = Date.parse('2026-12-26T12:00:00Z')
const message = (title: string, status: string, createdAt = '2026-12-26T11:50:00Z') =>
  ({ createdAt, proposal: { id: 'p1', title, status } }) as unknown as ChatMessage

describe('menu alternatives', () => {
  it('asks only for a fresh, rejected menu that is the latest message', () => {
    expect(findRejectedMenu([message('Menu baru: Es Pandan', 'rejected')], now)?.id).toBe('p1')
    expect(findRejectedMenu([message('Menu baru: Es Pandan', 'pending_approval')], now)).toBeNull()
    expect(findRejectedMenu([message('Promo Sore', 'rejected')], now)).toBeNull()
    expect(
      findRejectedMenu([message('Menu baru: Es Pandan', 'rejected', '2026-12-26T09:00:00Z')], now)
    ).toBeNull()
  })

  it('recognises stop words', () => {
    expect(isStopRequest('cukup dulu')).toBe(true)
    expect(isStopRequest('Stop')).toBe(true)
    expect(isStopRequest('Buat menu baru')).toBe(false)
  })
})
