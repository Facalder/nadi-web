'use client'

import { useTheme } from 'next-themes'
import { Toaster as Sonner, type ToasterProps } from 'sonner'
import {
  CheckCircleIcon,
  InfoIcon,
  WarningIcon,
  XCircleIcon,
  SpinnerIcon
} from '@phosphor-icons/react'

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = 'system' } = useTheme()

  return (
    <Sonner
      theme={theme as ToasterProps['theme']}
      className="toaster group"
      icons={{
        success: (
          <CheckCircleIcon
            weight="duotone"
            className="size-4 text-emerald-600 dark:text-emerald-400"
            aria-hidden="true"
          />
        ),
        info: (
          <InfoIcon
            weight="duotone"
            className="size-4 text-primary dark:text-[#7daeff]"
            aria-hidden="true"
          />
        ),
        warning: (
          <WarningIcon
            weight="duotone"
            className="size-4 text-amber-600 dark:text-amber-400"
            aria-hidden="true"
          />
        ),
        error: (
          <XCircleIcon weight="duotone" className="size-4 text-destructive" aria-hidden="true" />
        ),
        loading: <SpinnerIcon className="size-4 animate-spin" aria-hidden="true" />
      }}
      style={
        {
          '--normal-bg': 'var(--popover)',
          '--normal-text': 'var(--popover-foreground)',
          '--normal-border': 'var(--border)',
          '--border-radius': 'var(--radius-xl)'
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: 'cn-toast inset-shadow-ui-overlay'
        }
      }}
      {...props}
    />
  )
}

export { Toaster }
