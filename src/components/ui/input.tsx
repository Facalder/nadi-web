import * as React from 'react'
import { Input as InputPrimitive } from '@base-ui/react/input'
import { cn } from 'cn'

function Input({
  className,
  type,
  size = 'default',
  ...props
}: Omit<React.ComponentProps<'input'>, 'size'> & {
  size?: 'sm' | 'default' | 'lg'
}) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      data-size={size}
      className={cn(
        'h-9 w-full min-w-0 rounded-lg border border-input bg-[var(--control-bg)] bg-clip-padding px-3 py-1 text-base transition-[color,border-color,box-shadow] duration-150 outline-none file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground hover:border-zinc-400 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/20 data-[size=lg]:h-11 data-[size=lg]:file:h-7 data-[size=sm]:h-8 data-[size=sm]:file:h-5 md:text-sm dark:hover:border-zinc-600 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/35',
        className
      )}
      {...props}
    />
  )
}

export { Input }
