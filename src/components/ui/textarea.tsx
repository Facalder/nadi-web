import * as React from 'react'
import { cn } from 'cn'

function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        'flex field-sizing-content min-h-20 w-full min-w-0 resize-none rounded-lg border border-input bg-[var(--control-bg)] bg-clip-padding px-3 py-2.5 text-base transition-[color,border-color,box-shadow] duration-150 outline-none placeholder:text-muted-foreground hover:border-zinc-400 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/20 md:text-sm dark:hover:border-zinc-600 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/35',
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
