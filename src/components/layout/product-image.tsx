'use client'

import Image from 'next/image'
import { useState } from 'react'
import { ImageSquareIcon } from '@phosphor-icons/react'
import { cn } from 'cn'

export function ProductImage({
  src,
  alt,
  sizes,
  fallbackMessage = 'Belum ada foto',
  showFallbackMessage = false,
  className,
  imageClassName
}: {
  src: string | null | undefined
  alt: string
  sizes: string
  fallbackMessage?: string
  showFallbackMessage?: boolean
  className?: string
  imageClassName?: string
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const validSrc = src?.trim() || null
  const showImage = Boolean(validSrc && failedSrc !== validSrc)

  return (
    <div
      data-slot="product-image"
      className={cn(
        'relative flex items-center justify-center overflow-hidden bg-muted/60 inset-shadow-ui-input',
        className
      )}
    >
      {showImage && validSrc ? (
        <Image
          src={validSrc}
          alt={alt}
          fill
          unoptimized
          sizes={sizes}
          onError={() => setFailedSrc(validSrc)}
          className={cn('object-cover', imageClassName)}
        />
      ) : (
        <div className="flex flex-col items-center justify-center gap-1.5 px-3 text-center">
          <span
            aria-hidden="true"
            className={cn(
              'inline-flex items-center justify-center rounded-lg border border-border/70 bg-background/85 inset-shadow-btn-surface',
              showFallbackMessage ? 'size-9' : 'size-6 border-0 bg-transparent'
            )}
          >
            <ImageSquareIcon
              className={showFallbackMessage ? 'size-4.5' : 'size-4 opacity-70'}
              aria-hidden="true"
            />
          </span>
          {showFallbackMessage && (
            <span className="text-xs font-medium text-muted-foreground">{fallbackMessage}</span>
          )}
        </div>
      )}
    </div>
  )
}
