'use client'

import { RouteErrorView } from '@/components/layout/route-error-view'

export default function ErrorPage({
  error,
  reset,
  retry
}: {
  error: unknown
  reset?: () => void
  retry?: () => void
}) {
  return <RouteErrorView error={error} reset={reset} retry={retry} layout="page" />
}
