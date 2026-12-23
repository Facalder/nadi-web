import { Spinner } from '@/components/ui/spinner'

export const IndikatorMuat = () => {
  return (
    <div className="mx-auto flex w-fit items-center gap-4 rounded-2xl border border-border bg-card p-4">
      <Spinner className="size-4" />
      <Spinner className="size-6 text-primary" />
      <span className="type-body-sm text-muted-foreground">Memuat data inventaris…</span>
    </div>
  )
}
