import type { ReactNode } from 'react'
import { useId } from 'react'

export function SettingsRow({
  title,
  description,
  actions,
  children
}: {
  title: string
  description: ReactNode
  actions?: ReactNode
  children: ReactNode
}) {
  const headingId = useId()
  return (
    <section
      aria-labelledby={headingId}
      className="grid min-w-0 grid-cols-1 gap-4 border-t border-border pt-8 first:border-t-0 first:pt-0 @3xl/settings:grid-cols-[minmax(0,17rem)_minmax(0,1fr)] @3xl/settings:gap-10"
    >
      <div className="flex min-w-0 flex-col items-start gap-3">
        <div className="flex flex-col gap-1">
          <h2 id={headingId} className="text-base font-semibold tracking-tight">
            {title}
          </h2>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
        {actions}
      </div>
      <div className="flex min-w-0 flex-col gap-4">{children}</div>
    </section>
  )
}
