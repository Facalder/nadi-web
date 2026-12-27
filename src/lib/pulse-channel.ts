import type { AppPulseDto } from '@/shared/pulse-schemas'

export type PulseLeaderMessage =
  | { type: 'pulse_hello'; tabId: string; ts: number; intervalMs: number }
  | { type: 'leader_claim'; tabId: string; ts: number; intervalMs: number }
  | { type: 'leader_release'; tabId: string; ts: number }
  | {
      type: 'pulse_data'
      tabId: string
      ts: number
      intervalMs: number
      payload: AppPulseDto
    }
  | { type: 'pulse_auth_error'; tabId: string; ts: number }

export type PulseChannelAdapter = {
  postMessage: (message: PulseLeaderMessage) => void
  onMessage: (handler: (message: PulseLeaderMessage) => void) => () => void
  close: () => void
}

export type PulseCoordinatorOptions = {
  tabId: string
  initialIntervalMs: number
  channel: PulseChannelAdapter | null
  now?: () => number
  claimDelayMs?: number
  onPoll: () => void
  onData: (payload: AppPulseDto) => void
  onAuthError: () => void
}

export type PulseCoordinator = {
  start: () => void
  stop: () => void
  isLeader: () => boolean
  updateInterval: (intervalMs: number) => void
  broadcastData: (payload: AppPulseDto) => void
  broadcastAuthError: () => void
  requestImmediatePoll: () => void
}

type CoordinatorState = {
  intervalMs: number
  leader: boolean
  stopped: boolean
  activeLeaderId: string | null
  activeLeaderIntervalMs: number
  pollTimer: ReturnType<typeof setTimeout> | null
  claimTimer: ReturnType<typeof setTimeout> | null
  leaseTimer: ReturnType<typeof setTimeout> | null
  unsubscribe: (() => void) | null
}

const MIN_LEASE_MS = 25_000
const CLAIM_DELAY_MS = 120

function shouldYieldTo(myInterval: number, myId: string, otherInterval: number, otherId: string) {
  if (otherId === myId) return false
  if (otherInterval !== myInterval) return otherInterval < myInterval
  return otherId < myId
}

function clearTimer(timer: ReturnType<typeof setTimeout> | null): void {
  if (timer !== null) clearTimeout(timer)
}

function clearAllTimers(state: CoordinatorState): void {
  clearTimer(state.pollTimer)
  clearTimer(state.claimTimer)
  clearTimer(state.leaseTimer)
  state.pollTimer = null
  state.claimTimer = null
  state.leaseTimer = null
}

function postClaim(options: PulseCoordinatorOptions, state: CoordinatorState, now: () => number) {
  options.channel?.postMessage({
    type: 'leader_claim',
    tabId: options.tabId,
    ts: now(),
    intervalMs: state.intervalMs
  })
}

function shouldTakeFollowerRole(
  options: PulseCoordinatorOptions,
  state: CoordinatorState,
  otherInterval: number,
  otherId: string
) {
  return !state.leader || shouldYieldTo(state.intervalMs, options.tabId, otherInterval, otherId)
}

function createTimers(
  options: PulseCoordinatorOptions,
  state: CoordinatorState,
  now: () => number
) {
  function schedulePoll(delayMs: number): void {
    clearTimer(state.pollTimer)
    if (state.stopped || !state.leader) return
    state.pollTimer = setTimeout(() => {
      state.pollTimer = null
      if (state.stopped || !state.leader) return
      postClaim(options, state, now)
      options.onPoll()
      schedulePoll(state.intervalMs)
    }, delayMs)
  }

  function scheduleLeaseWatch(leaderIntervalMs: number): void {
    clearTimer(state.leaseTimer)
    if (state.stopped || state.leader || !options.channel) return
    const waitMs = Math.max(leaderIntervalMs * 2, MIN_LEASE_MS) + 1_000
    state.leaseTimer = setTimeout(() => {
      state.leaseTimer = null
      if (!state.stopped && !state.leader) claim(true)
    }, waitMs)
  }

  function claim(pollImmediately: boolean): void {
    if (state.stopped) return
    clearTimer(state.claimTimer)
    clearTimer(state.leaseTimer)
    state.claimTimer = null
    state.leaseTimer = null
    state.leader = true
    state.activeLeaderId = options.tabId
    state.activeLeaderIntervalMs = state.intervalMs
    postClaim(options, state, now)
    if (pollImmediately) options.onPoll()
    schedulePoll(state.intervalMs)
  }

  function yieldTo(otherTabId: string, otherIntervalMs: number): void {
    state.leader = false
    state.activeLeaderId = otherTabId
    state.activeLeaderIntervalMs = otherIntervalMs
    clearTimer(state.pollTimer)
    clearTimer(state.claimTimer)
    state.pollTimer = null
    state.claimTimer = null
    scheduleLeaseWatch(otherIntervalMs)
  }

  function scheduleClaim(delayMs: number, pollImmediately: boolean): void {
    clearTimer(state.claimTimer)
    if (state.stopped || state.leader) return
    state.claimTimer = setTimeout(() => {
      state.claimTimer = null
      claim(pollImmediately)
    }, delayMs)
  }

  return { schedulePoll, claim, yieldTo, scheduleClaim }
}

function handleCoordinatorMessage(
  message: PulseLeaderMessage,
  options: PulseCoordinatorOptions,
  state: CoordinatorState,
  timers: ReturnType<typeof createTimers>,
  now: () => number
): void {
  if (state.stopped || message.tabId === options.tabId) return
  if (message.type === 'pulse_hello') {
    if (
      state.leader &&
      !shouldYieldTo(state.intervalMs, options.tabId, message.intervalMs, message.tabId)
    ) {
      postClaim(options, state, now)
    }
    return
  }
  if (message.type === 'leader_claim') {
    if (shouldTakeFollowerRole(options, state, message.intervalMs, message.tabId)) {
      timers.yieldTo(message.tabId, message.intervalMs)
    }
    return
  }
  if (message.type === 'leader_release' && state.activeLeaderId === message.tabId) {
    state.activeLeaderId = null
    clearTimer(state.leaseTimer)
    state.leaseTimer = null
    let jitter = 0
    for (let i = 0; i < options.tabId.length; i += 1) {
      jitter = (jitter * 31 + options.tabId.charCodeAt(i)) % 100
    }
    timers.scheduleClaim(50 + jitter, true)
    return
  }
  if (message.type === 'pulse_data') {
    if (shouldTakeFollowerRole(options, state, message.intervalMs, message.tabId)) {
      timers.yieldTo(message.tabId, message.intervalMs)
    }
    options.onData(message.payload)
    return
  }
  if (message.type === 'pulse_auth_error') options.onAuthError()
}

export function createPulseCoordinator(options: PulseCoordinatorOptions): PulseCoordinator {
  const now = options.now ?? (() => Date.now())
  const claimDelayMs = options.claimDelayMs ?? CLAIM_DELAY_MS
  const state: CoordinatorState = {
    intervalMs: options.initialIntervalMs,
    leader: false,
    stopped: false,
    activeLeaderId: null,
    activeLeaderIntervalMs: options.initialIntervalMs,
    pollTimer: null,
    claimTimer: null,
    leaseTimer: null,
    unsubscribe: null
  }
  const timers = createTimers(options, state, now)

  return {
    start() {
      state.stopped = false
      if (!options.channel) {
        timers.claim(false)
        return
      }
      state.unsubscribe = options.channel.onMessage((msg) =>
        handleCoordinatorMessage(msg, options, state, timers, now)
      )
      timers.scheduleClaim(claimDelayMs, false)
      options.channel.postMessage({
        type: 'pulse_hello',
        tabId: options.tabId,
        ts: now(),
        intervalMs: state.intervalMs
      })
    },
    stop() {
      state.stopped = true
      clearAllTimers(state)
      state.unsubscribe?.()
      state.unsubscribe = null
      if (state.leader) {
        options.channel?.postMessage({ type: 'leader_release', tabId: options.tabId, ts: now() })
      }
      state.leader = false
    },
    isLeader: () => state.leader,
    updateInterval(nextIntervalMs) {
      state.intervalMs = nextIntervalMs
      if (state.stopped) return
      if (state.leader) {
        postClaim(options, state, now)
        timers.schedulePoll(state.intervalMs)
        return
      }
      if (nextIntervalMs < state.activeLeaderIntervalMs) timers.claim(true)
    },
    broadcastData(payload) {
      if (!state.leader) return
      options.channel?.postMessage({
        type: 'pulse_data',
        tabId: options.tabId,
        ts: now(),
        intervalMs: state.intervalMs,
        payload
      })
    },
    broadcastAuthError() {
      if (!state.leader) return
      options.channel?.postMessage({ type: 'pulse_auth_error', tabId: options.tabId, ts: now() })
    },
    requestImmediatePoll() {
      if (state.stopped) return
      if (state.leader) {
        options.onPoll()
        timers.schedulePoll(state.intervalMs)
        return
      }
      if (!state.activeLeaderId || state.intervalMs <= state.activeLeaderIntervalMs) {
        timers.claim(true)
      }
    }
  }
}
