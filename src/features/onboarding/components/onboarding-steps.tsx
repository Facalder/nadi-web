'use client'

import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Questionnaire,
  QuestionnaireChoice,
  QuestionnaireChoiceDescription,
  QuestionnaireChoices,
  QuestionnaireDescription,
  QuestionnaireItem,
  QuestionnaireTitle
} from '@/components/ui/questionnaire'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import {
  BUSINESS_TYPE_DESCRIPTIONS,
  BUSINESS_TYPE_LABELS,
  DATA_SETUP_LABELS,
  slugifyWorkspace
} from '@/features/onboarding/components/onboarding-preview'
import type { DataSetupMode, OnboardingDraft } from '@/features/onboarding/types'
import { BUSINESS_TYPES } from '@/shared/enums'

const TIMEZONES = [
  { value: 'Asia/Jakarta', label: 'WIB (Asia/Jakarta)' },
  { value: 'Asia/Makassar', label: 'WITA (Asia/Makassar)' },
  { value: 'Asia/Jayapura', label: 'WIT (Asia/Jayapura)' }
] as const

const DATA_OPTIONS: Array<{ value: DataSetupMode; description: string }> = [
  { value: 'empty', description: 'Atur katalog dan stok secara bertahap dari nol.' },
  { value: 'import_csv', description: 'Unggah daftar produk atau pelanggan saat masuk nanti.' },
  { value: 'pos_first', description: 'Buka tampilan kasir untuk uji pencatatan transaksi.' }
]

export function IdentityStep({
  draft,
  nameError,
  onChange,
  onClearError
}: {
  draft: OnboardingDraft
  nameError?: string
  onChange: (patch: Partial<OnboardingDraft>) => void
  onClearError: () => void
}) {
  return (
    <div className="flex flex-col gap-7">
      <Field data-invalid={nameError ? 'true' : undefined}>
        <FieldLabel htmlFor="workspace-name">Nama usaha atau toko</FieldLabel>
        <Input
          id="workspace-name"
          name="workspaceName"
          type="text"
          size="lg"
          autoComplete="organization"
          enterKeyHint="next"
          placeholder="Contoh: Kopi Sudut Senja…"
          required
          value={draft.workspaceName}
          aria-invalid={nameError ? 'true' : undefined}
          aria-describedby={nameError ? 'workspace-name-error' : 'workspace-name-desc'}
          onChange={(event) => {
            onChange({ workspaceName: event.target.value })
            if (nameError) {
              onClearError()
            }
          }}
        />
        <FieldDescription id="workspace-name-desc">
          Pratinjau tautan:{' '}
          <span className="type-mono text-foreground">
            nadi.app/{slugifyWorkspace(draft.workspaceName) || 'ruang-kerja-baru'}
          </span>
        </FieldDescription>
        {nameError && <FieldError id="workspace-name-error">{nameError}</FieldError>}
      </Field>

      <Questionnaire onSubmit={(event) => event.preventDefault()}>
        <QuestionnaireItem name="businessType">
          <QuestionnaireTitle>Jenis usaha</QuestionnaireTitle>
          <QuestionnaireDescription>
            Menentukan contoh satuan, alur dapur, dan struktur katalog awal.
          </QuestionnaireDescription>
          <QuestionnaireChoices className="sm:grid-cols-2">
            {BUSINESS_TYPES.map((type) => (
              <QuestionnaireChoice
                key={type}
                value={type}
                checked={draft.businessType === type}
                onChange={() => onChange({ businessType: type })}
              >
                <span className="font-medium text-foreground">{BUSINESS_TYPE_LABELS[type]}</span>
                <QuestionnaireChoiceDescription>
                  {BUSINESS_TYPE_DESCRIPTIONS[type]}
                </QuestionnaireChoiceDescription>
              </QuestionnaireChoice>
            ))}
          </QuestionnaireChoices>
        </QuestionnaireItem>
      </Questionnaire>

      <Field>
        <FieldLabel htmlFor="workspace-timezone">Zona waktu operasional</FieldLabel>
        <Select
          value={draft.timezone}
          onValueChange={(value) => {
            if (typeof value === 'string') {
              onChange({ timezone: value })
            }
          }}
        >
          <SelectTrigger id="workspace-timezone" size="lg" className="w-full sm:w-72">
            <SelectValue placeholder="Pilih zona waktu…" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {TIMEZONES.map((tz) => (
                <SelectItem key={tz.value} value={tz.value}>
                  {tz.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>
    </div>
  )
}

export function DataSetupStep({
  value,
  onChange
}: {
  value: DataSetupMode
  onChange: (next: DataSetupMode) => void
}) {
  return (
    <Questionnaire onSubmit={(event) => event.preventDefault()}>
      <QuestionnaireItem name="dataSetup">
        <QuestionnaireTitle>Pilih cara memulai data</QuestionnaireTitle>
        <QuestionnaireDescription>
          Anda dapat mengganti pilihan ini atau mengimpor berkas kapan saja dari pengaturan.
        </QuestionnaireDescription>
        <QuestionnaireChoices>
          {DATA_OPTIONS.map((option) => (
            <QuestionnaireChoice
              key={option.value}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
            >
              <span className="font-medium text-foreground">{DATA_SETUP_LABELS[option.value]}</span>
              <QuestionnaireChoiceDescription>{option.description}</QuestionnaireChoiceDescription>
            </QuestionnaireChoice>
          ))}
        </QuestionnaireChoices>
      </QuestionnaireItem>
    </Questionnaire>
  )
}
