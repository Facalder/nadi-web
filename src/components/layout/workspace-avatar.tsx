'use client'

import Image from 'next/image'
import { useState } from 'react'
import { getInitials } from '@/shared/format'
import { cn } from 'cn'

export function WorkspaceAvatar({
  name,
  logoUrl,
  size = 'sm',
  className
}: {
  name: string
  logoUrl?: string | null
  size?: 'sm' | 'md'
  className?: string
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const validSrc = logoUrl?.trim() || null
  const showImage = Boolean(validSrc && failedSrc !== validSrc)
  const sizeClass = size === 'md' ? 'size-8 rounded-lg text-xs' : 'size-7 rounded-lg text-[11px]'

  return (
    <span
      data-slot="workspace-avatar"
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center overflow-hidden border border-border/80 bg-primary/10 font-semibold text-primary inset-shadow-btn-surface',
        sizeClass,
        className
      )}
    >
      {showImage && validSrc ? (
        <Image
          src={validSrc}
          alt={`Logo ${name}`}
          fill
          unoptimized
          sizes={size === 'md' ? '32px' : '28px'}
          onError={() => setFailedSrc(validSrc)}
          className="bg-background object-cover"
        />
      ) : (
        <span aria-hidden="true">{getInitials(name)}</span>
      )}
    </span>
  )
}
