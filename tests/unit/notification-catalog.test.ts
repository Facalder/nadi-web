import { describe, expect, it } from 'vitest'
import {
  buildNotificationFromEvent,
  parseMutedCategoriesJson
} from '@/server/modules/notifications/notification-catalog'
import { isSafeInternalActionUrl } from '@/shared/media-notification-schemas'

describe('notification catalog & safety', () => {
  it('accepts only safe internal relative action URLs', () => {
    expect(isSafeInternalActionUrl('/dashboard?next=%2Fproduk')).toBe(true)
    expect(isSafeInternalActionUrl('/dashboard/owner/pos')).toBe(true)
    expect(isSafeInternalActionUrl('//evil.com/phish')).toBe(false)
    expect(isSafeInternalActionUrl('https://evil.com/phish')).toBe(false)
    expect(isSafeInternalActionUrl('/\\evil.com')).toBe(false)
    expect(isSafeInternalActionUrl('javascript:alert(1)')).toBe(false)
    expect(isSafeInternalActionUrl(null)).toBe(false)
  })

  it('builds structured events with sourceModule, eventKey, and dedupKey', () => {
    const stock = buildNotificationFromEvent({
      eventKey: 'stock.low_threshold_reached',
      workspaceId: 'ws-1',
      txId: 'tx-1',
      receiptNo: 'INV-001'
    })
    expect(stock.eventKey).toBe('stock.low_threshold_reached')
    expect(stock.sourceModule).toBe('pos')
    expect(stock.category).toBe('stock_alert')
    expect(stock.dedupKey).toBe('stock_low:ws-1')
    expect(isSafeInternalActionUrl(stock.actionUrl)).toBe(true)

    const killSwitch = buildNotificationFromEvent({
      eventKey: 'governance.kill_switch_activated',
      workspaceId: 'ws-1',
      actorName: 'Budi',
      reason: 'Perlu cek manual',
      haltedProposalsCount: 3
    })
    expect(killSwitch.category).toBe('system')
    expect(killSwitch.severity).toBe('critical')
    expect(killSwitch.sourceModule).toBe('governance')
  })

  it('parses muted categories safely and ignores unknown entries', () => {
    expect(parseMutedCategoriesJson('["pos_kitchen","unknown"]')).toEqual(['pos_kitchen'])
    expect(parseMutedCategoriesJson('{invalid')).toEqual([])
    expect(parseMutedCategoriesJson(null)).toEqual([])
  })
})
