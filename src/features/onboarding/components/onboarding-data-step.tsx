'use client'

import {
  Questionnaire,
  QuestionnaireChoice,
  QuestionnaireChoiceDescription,
  QuestionnaireChoices,
  QuestionnaireDescription,
  QuestionnaireItem,
  QuestionnaireTitle
} from '@/components/ui/questionnaire'
import { ImportPanel } from '@/features/onboarding/components/onboarding-import-panel'
import { ManualQuickPanel } from '@/features/onboarding/components/onboarding-manual-panel'
import { DATA_SETUP_LABELS } from '@/features/onboarding/components/onboarding-preview'
import { StarterPackPanel } from '@/features/onboarding/components/onboarding-starter-panel'
import type { DataSetupMode, OnboardingDraft } from '@/features/onboarding/types'

const DATA_OPTIONS: readonly { value: Exclude<DataSetupMode, 'skip'>; description: string }[] = [
  {
    value: 'starter_pack',
    description: 'Langsung terisi contoh barang sesuai jenis usaha. Pilih mana yang ingin dipakai.'
  },
  {
    value: 'manual_quick',
    description: 'Ketik 1 sampai 5 barang pertama lengkap dengan harga jual, stok, dan satuan.'
  },
  {
    value: 'import_csv',
    description: 'Unduh contoh berkas Excel/CSV lalu pilih berkas daftar barang dari perangkatmu.'
  }
]

export function DataSetupStep({
  draft,
  needsImportReupload = false,
  importFileName = null,
  uploadedImportId = null,
  onChange
}: {
  draft: OnboardingDraft
  needsImportReupload?: boolean
  importFileName?: string | null
  uploadedImportId?: string | null
  onChange: (patch: Partial<OnboardingDraft>) => void
}) {
  const activeMode = draft.dataSetup === 'skip' ? 'starter_pack' : draft.dataSetup

  return (
    <div className="flex flex-col gap-5">
      <Questionnaire onSubmit={(event) => event.preventDefault()}>
        <QuestionnaireItem name="dataSetup">
          <QuestionnaireTitle className="sr-only">
            Pilih cara mengisi barang awal
          </QuestionnaireTitle>
          <QuestionnaireDescription className="sr-only">
            Pilihan ini bisa diubah kapan saja dari pengaturan toko.
          </QuestionnaireDescription>
          <QuestionnaireChoices>
            {DATA_OPTIONS.map((option) => (
              <QuestionnaireChoice
                key={option.value}
                value={option.value}
                checked={activeMode === option.value}
                onChange={() => onChange({ dataSetup: option.value })}
              >
                <span className="font-medium text-foreground">
                  {DATA_SETUP_LABELS[option.value]}
                </span>
                <QuestionnaireChoiceDescription>
                  {option.description}
                </QuestionnaireChoiceDescription>
              </QuestionnaireChoice>
            ))}
          </QuestionnaireChoices>
        </QuestionnaireItem>
      </Questionnaire>

      <div key={activeMode} className="ui-reveal-enter">
        {activeMode === 'starter_pack' && <StarterPackPanel draft={draft} onChange={onChange} />}
        {activeMode === 'manual_quick' && <ManualQuickPanel draft={draft} onChange={onChange} />}
        {activeMode === 'import_csv' && (
          <ImportPanel
            draft={draft}
            needsReupload={needsImportReupload}
            reuploadFileName={importFileName}
            uploadedImportId={uploadedImportId}
            onChange={onChange}
          />
        )}
      </div>
    </div>
  )
}
