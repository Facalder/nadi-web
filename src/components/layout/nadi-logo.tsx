import type { CSSProperties } from 'react'
import { SITE_METADATA } from '@/shared/site-metadata'
import { cn } from 'cn'

type NadiLogoProps = {
  size?: 'sm' | 'md'
  tone?: 'default' | 'muted'
  className?: string
  wordmarkClassName?: string
}

const SIZE_CONFIG = {
  sm: {
    gap: 'gap-1.5',
    mark: 'size-3.5',
    text: 'text-base'
  },
  md: {
    gap: 'gap-2',
    mark: 'size-5',
    text: 'text-[1.375rem]'
  }
} as const

const MARK_MASK_STYLE = {
  mask: `url("${SITE_METADATA.logoPath}") no-repeat center / contain`,
  WebkitMask: `url("${SITE_METADATA.logoPath}") no-repeat center / contain`
} as const satisfies CSSProperties

export function NadiLogo({
  size = 'md',
  tone = 'default',
  className,
  wordmarkClassName
}: NadiLogoProps) {
  const config = SIZE_CONFIG[size]

  return (
    <span
      data-slot="nadi-logo"
      className={cn(
        'inline-flex shrink-0 items-center font-heading font-bold tracking-[-0.02em] whitespace-nowrap select-none [font-optical-sizing:auto] [font-size-adjust:from-font] [font-synthesis:none]',
        config.gap,
        tone === 'muted' ? 'text-muted-foreground' : 'text-foreground',
        className
      )}
    >
      <span
        aria-hidden="true"
        style={MARK_MASK_STYLE}
        className={cn(
          'pointer-events-none shrink-0 forced-color-adjust-none',
          config.mark,
          tone === 'muted' ? 'bg-current' : 'bg-icon-primary'
        )}
      />
      <span className={cn('leading-none type-trim', config.text, wordmarkClassName)}>
        {SITE_METADATA.wordmark}
      </span>
    </span>
  )
}
