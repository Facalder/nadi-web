'use client'

import { usePathname, useSearchParams } from 'next/navigation'
import { useCallback } from 'react'

export function useUrlParams() {
  const params = useSearchParams()
  const pathname = usePathname()
  const setParams = useCallback(
    (changes: Record<string, string | null>) => {
      const next = new URLSearchParams(window.location.search)
      for (const [key, value] of Object.entries(changes)) {
        if (value === null) next.delete(key)
        else next.set(key, value)
      }
      const query = next.toString()
      window.history.pushState(null, '', query ? `${pathname}?${query}` : pathname)
    },
    [pathname]
  )
  return [params, setParams] as const
}
