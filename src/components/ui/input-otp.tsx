'use client'

import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from 'cn'
import { OTPInput, OTPInputContext } from 'input-otp'

type InputOTPStyleContextValue = {
  size: 'sm' | 'default' | 'lg'
  variant: 'separated' | 'attached'
  fullWidth: boolean
}

const InputOTPStyleContext = React.createContext<InputOTPStyleContextValue>({
  size: 'default',
  variant: 'separated',
  fullWidth: false
})

const otpSlotVariants = cva(
  'relative flex items-center justify-center bg-[var(--control-bg)] bg-clip-padding font-mono font-semibold text-foreground tabular-nums lining-nums inset-shadow-ui-input transition-[color,box-shadow,border-color,background-color] duration-150 ease-[var(--ease-spring)] outline-none select-none data-[filled=true]:border-foreground/25 group-data-[invalid=true]/field:border-destructive/75 group-data-[invalid=true]/otp:border-destructive/75 aria-invalid:border-destructive data-[active=true]:z-10 data-[active=true]:border-ring data-[active=true]:ring-[3px] data-[active=true]:ring-ring/50 group-data-[invalid=true]/field:data-[active=true]:border-destructive group-data-[invalid=true]/field:data-[active=true]:ring-destructive/20 group-data-[invalid=true]/otp:data-[active=true]:border-destructive group-data-[invalid=true]/otp:data-[active=true]:ring-destructive/20 data-[active=true]:aria-invalid:border-destructive data-[active=true]:aria-invalid:ring-destructive/20 dark:group-data-[invalid=true]/field:data-[active=true]:ring-destructive/40 dark:group-data-[invalid=true]/otp:data-[active=true]:ring-destructive/40 dark:data-[active=true]:aria-invalid:ring-destructive/40',
  {
    variants: {
      variant: {
        separated: 'rounded-lg border border-input',
        attached:
          'border-y border-r border-input first:rounded-l-lg first:border-l last:rounded-r-lg'
      },
      size: {
        sm: 'h-9 w-9 text-base',
        default: 'h-11 w-10 text-base sm:h-12 sm:w-11 sm:text-lg',
        lg: 'h-12 w-11 text-lg sm:h-13 sm:w-12 sm:text-xl'
      },
      fullWidth: {
        true: 'w-auto min-w-9 max-w-12 flex-1',
        false: 'shrink-0'
      }
    },
    defaultVariants: {
      variant: 'separated',
      size: 'default',
      fullWidth: false
    }
  }
)

type InputOTPProps = React.ComponentProps<typeof OTPInput> & {
  slotSize?: VariantProps<typeof otpSlotVariants>['size']
  variant?: VariantProps<typeof otpSlotVariants>['variant']
  fullWidth?: boolean
  containerClassName?: string
}

function InputOTP({
  className,
  containerClassName,
  slotSize = 'default',
  variant = 'separated',
  fullWidth = false,
  ...props
}: InputOTPProps) {
  const isInvalid = props['aria-invalid'] === true || props['aria-invalid'] === 'true'
  const contextValue = React.useMemo<InputOTPStyleContextValue>(
    () => ({
      size: slotSize ?? 'default',
      variant: variant ?? 'separated',
      fullWidth: Boolean(fullWidth)
    }),
    [slotSize, variant, fullWidth]
  )

  return (
    <InputOTPStyleContext.Provider value={contextValue}>
      <OTPInput
        data-slot="input-otp"
        data-invalid={isInvalid ? 'true' : undefined}
        containerClassName={cn(
          'cn-input-otp group/otp flex items-center gap-1.5 sm:gap-2 has-disabled:opacity-50',
          fullWidth && 'w-full',
          containerClassName
        )}
        spellCheck={false}
        className={cn('disabled:cursor-not-allowed', className)}
        {...props}
      />
    </InputOTPStyleContext.Provider>
  )
}

function InputOTPGroup({ className, ...props }: React.ComponentProps<'div'>) {
  const { variant, fullWidth } = React.useContext(InputOTPStyleContext)

  return (
    <div
      data-slot="input-otp-group"
      className={cn(
        'flex items-center',
        variant === 'separated' ? 'gap-1.5 sm:gap-2' : 'rounded-lg',
        fullWidth && 'min-w-0 flex-1 justify-center',
        className
      )}
      {...props}
    />
  )
}

function InputOTPSlot({
  index,
  className,
  ...props
}: React.ComponentProps<'div'> & {
  index: number
}) {
  const inputOTPContext = React.useContext(OTPInputContext)
  const { size, variant, fullWidth } = React.useContext(InputOTPStyleContext)
  const { char, hasFakeCaret, isActive } = inputOTPContext?.slots[index] ?? {}

  return (
    <div
      data-slot="input-otp-slot"
      data-active={isActive}
      data-filled={Boolean(char)}
      className={cn(otpSlotVariants({ size, variant, fullWidth }), className)}
      {...props}
    >
      {char}
      {hasFakeCaret && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="h-[46%] w-0.5 animate-caret-blink rounded-full bg-primary duration-1000 motion-reduce:animate-none" />
        </div>
      )}
    </div>
  )
}

function InputOTPSeparator({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="input-otp-separator"
      className={cn('flex shrink-0 items-center justify-center px-0.5', className)}
      role="separator"
      {...props}
    >
      <span
        aria-hidden="true"
        className="block h-0.5 w-2 shrink-0 rounded-full bg-muted-foreground/45 sm:w-2.5"
      />
    </div>
  )
}

export { InputOTP, InputOTPGroup, InputOTPSlot, InputOTPSeparator }
