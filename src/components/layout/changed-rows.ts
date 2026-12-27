'use client'

import { useEffect, useMemo, useState } from 'react'

const FLASH_MS = 800
const NO_IDS: ReadonlySet<string> = new Set()

export function diffRowIds(
  previous: ReadonlyMap<string, string>,
  next: ReadonlyMap<string, string>
): ReadonlySet<string> {
  if (previous.size === 0) return NO_IDS
  return new Set([...next].filter(([id, row]) => previous.get(id) !== row).map(([id]) => id))
}

export function useChangedRowIds<T>(rows: readonly T[], getRowId: (row: T) => string) {
  const snapshot = useMemo(
    () => new Map(rows.map((row) => [getRowId(row), JSON.stringify(row)])),
    [rows, getRowId]
  )
  const signature = useMemo(() => JSON.stringify([...snapshot]), [snapshot])
  const [state, setState] = useState({ signature, snapshot, changed: NO_IDS })

  if (state.signature !== signature) {
    setState({ signature, snapshot, changed: diffRowIds(state.snapshot, snapshot) })
  }

  useEffect(() => {
    if (state.changed.size === 0) return
    const timer = window.setTimeout(
      () => setState((current) => ({ ...current, changed: NO_IDS })),
      FLASH_MS
    )
    return () => window.clearTimeout(timer)
  }, [state.changed])

  return state.changed
}
