import Image from 'next/image'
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
    icon: 14,
    iconClass: 'size-3.5',
    text: 'text-[0.9375rem]'
  },
  md: {
    gap: 'gap-2',
    icon: 20,
    iconClass: 'size-5',
    text: 'text-[1.375rem]'
  }
} as const

export function NadiLogo({
  size = 'md',
  tone = 'default',
  className,
  wordmarkClassName
}: NadiLogoProps) {
  const config = SIZE_CONFIG[size]

  return (
    <span
      className={cn(
        'inline-flex items-center font-heading font-bold tracking-normal [font-optical-sizing:auto] [font-synthesis:none]',
        config.gap,
        tone === 'muted' ? 'text-muted-foreground' : 'text-foreground',
        className
      )}
    >
      <Image
        src="/nadipos-logo.svg"
        alt=""
        width={config.icon}
        height={config.icon}
        unoptimized
        className={cn(
          'shrink-0',
          config.iconClass,
          tone === 'muted' && 'opacity-65 grayscale dark:invert'
        )}
      />
      <span className={cn('leading-none type-trim', config.text, wordmarkClassName)}>nadi</span>
    </span>
  )
}
