'use client'

import { useEffect, useRef } from 'react'
import { cn } from 'cn'

export function AdaptiveLoadingBar({ active, className }: { active: boolean; className?: string }) {
  const barRef = useRef<HTMLSpanElement | null>(null)
  const wasActiveRef = useRef(false)

  useEffect(() => {
    const el = barRef.current
    if (!el) return

    if (active) {
      let rafId = 0
      const delayTimer = window.setTimeout(() => {
        wasActiveRef.current = true
        const start = performance.now()
        el.style.transition = 'opacity 150ms var(--ease-fluid)'
        el.style.opacity = '1'
        el.style.transform = 'scaleX(0.06)'

        const tick = (now: number) => {
          const elapsed = Math.max(0, now - start)
          const ratio = Math.min(0.92, 0.06 + (1 - Math.exp(-elapsed / 1400)) * 0.86)
          el.style.transform = `scaleX(${ratio.toFixed(4)})`
          rafId = window.requestAnimationFrame(tick)
        }

        rafId = window.requestAnimationFrame(tick)
      }, 180)

      return () => {
        window.clearTimeout(delayTimer)
        if (rafId) window.cancelAnimationFrame(rafId)
      }
    }

    if (!wasActiveRef.current) {
      el.style.opacity = '0'
      el.style.transform = 'scaleX(0)'
      return
    }

    wasActiveRef.current = false
    el.style.transition = 'transform 180ms var(--ease-fluid), opacity 240ms var(--ease-fluid) 140ms'
    el.style.transform = 'scaleX(1)'
    el.style.opacity = '0'

    const timer = window.setTimeout(() => {
      if (barRef.current) {
        barRef.current.style.transition = 'none'
        barRef.current.style.transform = 'scaleX(0)'
      }
    }, 400)

    return () => window.clearTimeout(timer)
  }, [active])

  return (
    <div
      aria-hidden="true"
      data-slot="adaptive-loading-bar"
      className={cn('pointer-events-none h-0.5 w-full overflow-hidden bg-transparent', className)}
    >
      <span
        ref={barRef}
        className="block h-full w-full origin-left bg-primary opacity-0"
        style={{ transform: 'scaleX(0)' }}
      />
    </div>
  )
}
