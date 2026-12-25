'use client'

import { useSyncExternalStore } from 'react'
import { useTheme } from 'next-themes'
import { THEME_OPTIONS } from '@/components/layout/theme-options'
import { Field, FieldLabel, FieldTitle } from '@/components/ui/field'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { SettingsRow } from './settings-row'

const emptySubscribe = () => () => {}

export function AccountAppearanceSection() {
  const { theme, setTheme } = useTheme()
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  )
  return (
    <SettingsRow
      title="Tampilan"
      description="Warna layar untuk perangkat ini. Perubahan langsung diterapkan."
    >
      <RadioGroup
        name="theme"
        aria-label="Tema tampilan"
        value={mounted ? (theme ?? 'system') : 'system'}
        onValueChange={(next) => setTheme(String(next))}
        className="grid-cols-1 @md/settings:grid-cols-3 @3xl/settings:grid-cols-1 @5xl/settings:grid-cols-3"
      >
        {THEME_OPTIONS.map((option) => {
          const Icon = option.icon
          return (
            <FieldLabel key={option.value} htmlFor={`theme-${option.value}`}>
              <Field orientation="horizontal" className="h-full items-center">
                <FieldTitle>
                  <Icon weight="duotone" className="size-4" aria-hidden="true" />
                  {option.label}
                </FieldTitle>
                <RadioGroupItem id={`theme-${option.value}`} value={option.value} />
              </Field>
            </FieldLabel>
          )
        })}
      </RadioGroup>
    </SettingsRow>
  )
}
