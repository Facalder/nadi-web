'use client'

import { APP_CONSTANTS } from '@/shared/constants'
import { cn } from 'cn'

type StrengthTier = {
  label: string
  barClassName: string
  textClassName: string
}

const STRENGTH_TIERS: readonly StrengthTier[] = [
  {
    label: 'Belum diisi',
    barClassName: 'bg-muted',
    textClassName: 'text-muted-foreground'
  },
  {
    label: 'Lemah',
    barClassName: 'bg-destructive',
    textClassName: 'text-destructive'
  },
  {
    label: 'Cukup',
    barClassName: 'bg-amber-600 dark:bg-amber-400',
    textClassName: 'text-amber-800 dark:text-amber-400'
  },
  {
    label: 'Kuat',
    barClassName: 'bg-primary dark:bg-[#7daeff]',
    textClassName: 'text-primary dark:text-[#7daeff]'
  },
  {
    label: 'Sangat kuat',
    barClassName: 'bg-emerald-600 dark:bg-emerald-400',
    textClassName: 'text-emerald-800 dark:text-emerald-400'
  }
]

function evaluatePassword(password: string) {
  const rules = [
    {
      id: 'length',
      label: `${APP_CONSTANTS.MIN_PASSWORD_LENGTH}+ karakter`,
      met: password.length >= APP_CONSTANTS.MIN_PASSWORD_LENGTH
    },
    { id: 'case', label: 'A-Z & a-z', met: /[a-z]/.test(password) && /[A-Z]/.test(password) },
    { id: 'number', label: 'Angka', met: /\d/.test(password) },
    { id: 'symbol', label: 'Simbol', met: /[^A-Za-z0-9]/.test(password) }
  ]
  const score = rules.filter((rule) => rule.met).length
  return { rules, score, tier: STRENGTH_TIERS[score] }
}

export function PasswordStrengthMeter({ id, password }: { id: string; password: string }) {
  const { rules, score, tier } = evaluatePassword(password)

  return (
    <div id={id} className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2 text-[13px] leading-snug">
        <span
          aria-live="polite"
          aria-atomic="true"
          className={cn('font-medium', tier.textClassName)}
        >
          Kekuatan: {tier.label}
        </span>
        <span className="type-numeric text-muted-foreground">{score}/4</span>
      </div>

      <ul className="grid grid-cols-4 gap-1.5">
        {rules.map((rule) => (
          <li key={rule.id} className="flex flex-col gap-1">
            <span
              aria-hidden="true"
              className={cn(
                'block h-1.5 w-full rounded-full transition-colors duration-200',
                rule.met ? tier.barClassName : 'bg-muted'
              )}
            />
            <span
              className={cn(
                'text-center text-[13px] leading-tight transition-colors duration-200',
                rule.met ? 'font-medium text-foreground' : 'text-muted-foreground'
              )}
            >
              {rule.label}
              <span className="sr-only">{rule.met ? ' (terpenuhi)' : ' (belum terpenuhi)'}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
