import { cn } from 'cn'

function Skeleton({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="skeleton"
      className={cn(
        'relative overflow-hidden rounded-lg bg-muted/85 inset-shadow-ui-input after:pointer-events-none after:absolute after:inset-0 after:bg-gradient-to-r after:from-transparent after:via-background/65 after:to-transparent after:animate-[skeleton-shimmer_1.6s_var(--ease-fluid)_infinite] dark:after:via-white/[0.06]',
        className
      )}
      {...props}
    />
  )
}

export { Skeleton }
