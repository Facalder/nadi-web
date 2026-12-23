'use client'

import { MoonIcon, SunIcon } from '@phosphor-icons/react'
import { useTheme } from 'next-themes'
import { useSyncExternalStore } from 'react'
import { Button } from '@/components/ui/button'

const emptySubscribe = () => () => {}

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { resolvedTheme, setTheme } = useTheme()
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  )

  const isDark = mounted && resolvedTheme === 'dark'

  return (
    <Button
      type="button"
      variant="outline"
      size={compact ? 'icon-lg' : 'lg'}
      aria-label={isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
    >
      {isDark ? (
        <SunIcon data-icon={compact ? undefined : 'inline-start'} aria-hidden="true" />
      ) : (
        <MoonIcon data-icon={compact ? undefined : 'inline-start'} aria-hidden="true" />
      )}
      {!compact && <span>{isDark ? 'Mode Terang' : 'Mode Gelap'}</span>}
    </Button>
  )
}
