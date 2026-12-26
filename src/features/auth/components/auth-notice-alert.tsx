'use client'

import { useState, type ReactNode } from 'react'
import {
  CheckCircleIcon,
  InfoIcon,
  WarningCircleIcon,
  WarningIcon,
  XIcon
} from '@phosphor-icons/react'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'

function NoticeIcon({ variant }: { variant: AuthNoticeState['variant'] }) {
  if (variant === 'success') return <CheckCircleIcon aria-hidden="true" />
  if (variant === 'warning') return <WarningIcon aria-hidden="true" />
  if (variant === 'destructive') return <WarningCircleIcon aria-hidden="true" />
  return <InfoIcon aria-hidden="true" />
}

export type AuthNoticeState = {
  variant: 'info' | 'success' | 'warning' | 'destructive'
  title: string
  message: string
  action?: ReactNode
}

export function AuthNoticeAlert({
  notice,
  onDismiss
}: {
  notice: AuthNoticeState | null
  onDismiss?: () => void
}) {
  const [renderedNotice, setRenderedNotice] = useState<AuthNoticeState | null>(notice)
  if (notice && notice !== renderedNotice) {
    setRenderedNotice(notice)
  }
  const open = Boolean(notice)
  const role =
    renderedNotice?.variant === 'destructive' || renderedNotice?.variant === 'warning'
      ? 'alert'
      : 'status'

  return (
    <div
      data-open={open ? 'true' : 'false'}
      aria-hidden={!open}
      inert={!open}
      className="group grid transition-[grid-template-rows,opacity,margin-top] duration-260 ease-[var(--ease-fluid)] data-[open=false]:mt-0 data-[open=false]:grid-rows-[0fr] data-[open=false]:opacity-0 data-[open=true]:mt-5 data-[open=true]:grid-rows-[1fr] data-[open=true]:opacity-100"
    >
      <div className="min-h-0 overflow-hidden">
        {renderedNotice && (
          <div className="motion-safe-shift transition-transform duration-260 ease-[var(--ease-fluid)] group-data-[open=false]:-translate-y-1.5 group-data-[open=true]:translate-y-0">
            <Alert
              variant={renderedNotice.variant}
              role={role}
              className={onDismiss ? 'pr-12' : undefined}
            >
              <NoticeIcon variant={renderedNotice.variant} />
              <AlertTitle>{renderedNotice.title}</AlertTitle>
              <AlertDescription>
                <p>{renderedNotice.message}</p>
              </AlertDescription>
              {renderedNotice.action && <AlertAction>{renderedNotice.action}</AlertAction>}
              {onDismiss && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Tutup pesan"
                  onClick={onDismiss}
                  className="absolute top-1.5 right-1.5"
                >
                  <XIcon aria-hidden="true" />
                </Button>
              )}
            </Alert>
          </div>
        )}
      </div>
    </div>
  )
}
