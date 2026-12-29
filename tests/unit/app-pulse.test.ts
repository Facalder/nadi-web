import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createPulseCoordinator,
  type PulseChannelAdapter,
  type PulseLeaderMessage
} from '@/lib/pulse-channel'
import {
  computePermissionsFingerprint,
  diffAppPulse,
  PULSE_FAST_MS,
  PULSE_HIDDEN_MS,
  PULSE_NORMAL_MS,
  resolvePulseIntervalMs,
  type AppPulseDto
} from '@/shared/pulse-schemas'

function createFakeBus() {
  const listeners = new Set<(message: PulseLeaderMessage) => void>()
  return {
    createAdapter(): PulseChannelAdapter {
      const ownHandlers = new Set<(message: PulseLeaderMessage) => void>()
      return {
        postMessage(message) {
          for (const listener of listeners) {
            if (!ownHandlers.has(listener)) {
              listener(message)
            }
          }
        },
        onMessage(handler) {
          ownHandlers.add(handler)
          listeners.add(handler)
          return () => {
            ownHandlers.delete(handler)
            listeners.delete(handler)
          }
        },
        close() {
          for (const handler of ownHandlers) {
            listeners.delete(handler)
          }
          ownHandlers.clear()
        }
      }
    }
  }
}

function makePulse(overrides?: Partial<AppPulseDto>): AppPulseDto {
  return {
    ts: 1_000,
    auth: {
      authenticated: true,
      userId: 'user-1',
      workspaceId: 'ws-1',
      workspaceStatus: 'active',
      roleId: 'role-1',
      permissionsFingerprint: '2:abcd1234'
    },
    notifications: { unreadCount: 1, latestId: 'notif-1' },
    kitchen: { marker: '1:100' },
    ...overrides
  }
}

describe('pulse-schemas', () => {
  it('menghitung fingerprint izin deterministik tanpa bergantung urutan atau duplikasi', () => {
    const a = computePermissionsFingerprint(['products:read', 'pos:kitchen', 'products:read'])
    const b = computePermissionsFingerprint(['pos:kitchen', 'products:read'])
    const c = computePermissionsFingerprint(['products:read'])
    expect(a).toBe(b)
    expect(a).not.toBe(c)
  })

  it('menentukan jeda sesuai rute, alarm dapur, dan visibilitas tab', () => {
    expect(
      resolvePulseIntervalMs({
        pathname: '/dasbor/pemilik/kasir',
        kitchenAlarmActive: false,
        isHidden: false
      })
    ).toBe(PULSE_FAST_MS)
    expect(
      resolvePulseIntervalMs({
        pathname: '/dasbor/koki/dapur',
        kitchenAlarmActive: false,
        isHidden: false
      })
    ).toBe(PULSE_FAST_MS)
    expect(
      resolvePulseIntervalMs({
        pathname: '/dasbor/pemilik',
        kitchenAlarmActive: true,
        isHidden: false
      })
    ).toBe(PULSE_FAST_MS)
    expect(
      resolvePulseIntervalMs({
        pathname: '/dasbor/pemilik',
        kitchenAlarmActive: false,
        isHidden: false
      })
    ).toBe(PULSE_NORMAL_MS)
    expect(
      resolvePulseIntervalMs({
        pathname: '/dasbor/pemilik/kasir',
        kitchenAlarmActive: true,
        isHidden: true
      })
    ).toBe(PULSE_HIDDEN_MS)
  })

  it('membedakan perubahan auth, notifikasi, dan dapur secara akurat', () => {
    const base = makePulse()
    expect(diffAppPulse(null, base)).toEqual({
      authChanged: false,
      notificationsChanged: false,
      notificationArrived: false,
      kitchenChanged: false,
      adminAlertsChanged: false
    })
    expect(
      diffAppPulse(base, makePulse({ notifications: { unreadCount: 0, latestId: 'notif-1' } }))
    ).toEqual({
      authChanged: false,
      notificationsChanged: true,
      notificationArrived: false,
      kitchenChanged: false,
      adminAlertsChanged: false
    })
    expect(
      diffAppPulse(base, makePulse({ notifications: { unreadCount: 2, latestId: 'notif-2' } }))
    ).toEqual({
      authChanged: false,
      notificationsChanged: true,
      notificationArrived: true,
      kitchenChanged: false,
      adminAlertsChanged: false
    })
    expect(diffAppPulse(base, makePulse({ kitchen: { marker: '2:200' } }))).toEqual({
      authChanged: false,
      notificationsChanged: false,
      notificationArrived: false,
      kitchenChanged: true,
      adminAlertsChanged: false
    })
    expect(
      diffAppPulse(
        base,
        makePulse({ auth: { ...base.auth, permissionsFingerprint: '1:99999999' } })
      )
    ).toEqual({
      authChanged: true,
      notificationsChanged: false,
      notificationArrived: false,
      kitchenChanged: false,
      adminAlertsChanged: false
    })
  })
})

describe('peringatan admin di pulse', () => {
  it('hanya menandai perubahan saat peringatan baru datang atau sudah dilihat', () => {
    const quiet = makePulse({ adminAlerts: { unseenCount: 0, marker: null } })
    const alerted = makePulse({ adminAlerts: { unseenCount: 1, marker: 'incident-1:100' } })
    expect(diffAppPulse(quiet, alerted).adminAlertsChanged).toBe(true)
    expect(diffAppPulse(alerted, alerted).adminAlertsChanged).toBe(false)
    expect(diffAppPulse(alerted, quiet).adminAlertsChanged).toBe(true)
    expect(diffAppPulse(alerted, makePulse()).adminAlertsChanged).toBe(false)
  })
})

describe('createPulseCoordinator', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('memastikan dua tab hanya mengirim satu rangkaian polling dan membagi hasil', () => {
    const bus = createFakeBus()
    const pollsA = vi.fn()
    const pollsB = vi.fn()
    const dataA = vi.fn()
    const dataB = vi.fn()
    const authErrB = vi.fn()

    const tabA = createPulseCoordinator({
      tabId: 'tab-a',
      initialIntervalMs: PULSE_NORMAL_MS,
      channel: bus.createAdapter(),
      claimDelayMs: 50,
      onPoll: pollsA,
      onData: dataA,
      onAuthError: vi.fn()
    })
    const tabB = createPulseCoordinator({
      tabId: 'tab-b',
      initialIntervalMs: PULSE_NORMAL_MS,
      channel: bus.createAdapter(),
      claimDelayMs: 50,
      onPoll: pollsB,
      onData: dataB,
      onAuthError: authErrB
    })

    tabA.start()
    vi.advanceTimersByTime(60)
    expect(tabA.isLeader()).toBe(true)

    tabB.start()
    vi.advanceTimersByTime(60)
    expect(tabB.isLeader()).toBe(false)

    vi.advanceTimersByTime(PULSE_NORMAL_MS)
    expect(pollsA).toHaveBeenCalledTimes(1)
    expect(pollsB).toHaveBeenCalledTimes(0)

    const sample = makePulse()
    tabA.broadcastData(sample)
    expect(dataB).toHaveBeenCalledWith(sample)

    tabA.broadcastAuthError()
    expect(authErrB).toHaveBeenCalledTimes(1)

    tabA.stop()
    vi.advanceTimersByTime(200)
    expect(tabB.isLeader()).toBe(true)
    expect(pollsB).toHaveBeenCalledTimes(1)
  })

  it('memberi prioritas kepemimpinan ke tab operasional dengan jeda lebih cepat', () => {
    const bus = createFakeBus()
    const pollsDashboard = vi.fn()
    const pollsKasir = vi.fn()

    const dashboardTab = createPulseCoordinator({
      tabId: 'tab-a',
      initialIntervalMs: PULSE_NORMAL_MS,
      channel: bus.createAdapter(),
      claimDelayMs: 50,
      onPoll: pollsDashboard,
      onData: vi.fn(),
      onAuthError: vi.fn()
    })
    const kasirTab = createPulseCoordinator({
      tabId: 'tab-z',
      initialIntervalMs: PULSE_FAST_MS,
      channel: bus.createAdapter(),
      claimDelayMs: 50,
      onPoll: pollsKasir,
      onData: vi.fn(),
      onAuthError: vi.fn()
    })

    dashboardTab.start()
    vi.advanceTimersByTime(60)
    expect(dashboardTab.isLeader()).toBe(true)

    kasirTab.start()
    vi.advanceTimersByTime(60)
    expect(kasirTab.isLeader()).toBe(true)
    expect(dashboardTab.isLeader()).toBe(false)

    vi.advanceTimersByTime(PULSE_FAST_MS)
    expect(pollsKasir).toHaveBeenCalledTimes(1)
    expect(pollsDashboard).toHaveBeenCalledTimes(0)
  })
})
