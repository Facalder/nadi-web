import { Skeleton } from '@/components/ui/skeleton'

export const KerangkaMuat = () => {
  return (
    <div className="mx-auto flex max-w-sm flex-col gap-4 rounded-2xl border border-border bg-card p-4">
      <div className="flex items-center gap-3">
        <Skeleton className="size-10 rounded-full" />
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      </div>
      <Skeleton className="h-20 w-full" />
    </div>
  )
}
