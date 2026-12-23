'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { OnboardingShell } from '@/components/layout/onboarding-shell'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  InvitesStep,
  SummaryStep
} from '@/features/onboarding/components/onboarding-invites-summary'
import { OnboardingPreview } from '@/features/onboarding/components/onboarding-preview'
import { DataSetupStep, IdentityStep } from '@/features/onboarding/components/onboarding-steps'
import type { OnboardingDraft } from '@/features/onboarding/types'
import { ROUTES } from '@/shared/routes'
import { cn } from 'cn'

const STEPS = [
  {
    title: 'Identitas usaha',
    description: 'Lengkapi nama toko, jenis usaha, dan zona waktu operasional.'
  },
  {
    title: 'Sumber data awal',
    description: 'Tentukan cara termudah untuk mulai mengisi data ruang kerja.'
  },
  {
    title: 'Undang anggota',
    description: 'Tambahkan rekan kerja opsional, atau lewati untuk diatur nanti.'
  },
  {
    title: 'Ringkasan penyiapan',
    description: 'Periksa kembali detail sebelum membuka ruang kerja.'
  }
] as const

const INITIAL_DRAFT: OnboardingDraft = {
  workspaceName: '',
  businessType: 'coffee_shop',
  timezone: 'Asia/Jakarta',
  dataSetup: 'empty',
  invites: []
}

function StepNav({ stepIndex }: { stepIndex: number }) {
  return (
    <nav aria-label="Tahapan penyiapan">
      <ol className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
        {STEPS.map((step, index) => {
          const status = index < stepIndex ? 'done' : index === stepIndex ? 'current' : 'upcoming'
          return (
            <li
              key={step.title}
              aria-current={status === 'current' ? 'step' : undefined}
              className={cn(
                'flex items-center gap-1.5',
                status === 'current' && 'font-semibold text-foreground',
                status === 'done' && 'text-primary dark:text-[#6699FF]',
                status === 'upcoming' && 'text-muted-foreground'
              )}
            >
              <span className="type-numeric">{index + 1}.</span>
              <span>{step.title}</span>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

function WizardFooter({
  isFirst,
  isLast,
  isOptional,
  onBack,
  onSkip,
  onNext
}: {
  isFirst: boolean
  isLast: boolean
  isOptional: boolean
  onBack: () => void
  onSkip: () => void
  onNext: () => void
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        {!isFirst && (
          <Button type="button" variant="outline" size="lg" onClick={onBack}>
            Kembali
          </Button>
        )}
      </div>
      <div className="flex items-center gap-2">
        {isOptional && (
          <Button type="button" variant="ghost" size="lg" onClick={onSkip}>
            Lewati
          </Button>
        )}
        {isLast ? (
          <Link
            href={ROUTES.DASHBOARD}
            className={cn(buttonVariants({ variant: 'default', size: 'lg' }))}
          >
            Buka dashboard
          </Link>
        ) : (
          <Button type="button" size="lg" onClick={onNext}>
            Lanjutkan
          </Button>
        )}
      </div>
    </div>
  )
}

export function OnboardingWizard() {
  const headingRef = useRef<HTMLHeadingElement>(null)
  const hasMountedRef = useRef(false)
  const [stepIndex, setStepIndex] = useState(0)
  const [draft, setDraft] = useState<OnboardingDraft>(INITIAL_DRAFT)
  const [nameError, setNameError] = useState<string | undefined>()

  const currentStep = STEPS[stepIndex]

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true
      return
    }
    headingRef.current?.focus()
  }, [stepIndex])

  function updateDraft(patch: Partial<OnboardingDraft>) {
    setDraft((prev) => ({ ...prev, ...patch }))
  }

  function handleNext() {
    if (stepIndex === 0 && draft.workspaceName.trim().length < 2) {
      setNameError('Nama usaha minimal 2 karakter.')
      document.getElementById('workspace-name')?.focus()
      return
    }
    setNameError(undefined)
    setStepIndex((current) => Math.min(STEPS.length - 1, current + 1))
  }

  function handleBack() {
    setNameError(undefined)
    setStepIndex((current) => Math.max(0, current - 1))
  }

  return (
    <OnboardingShell
      step={stepIndex + 1}
      totalSteps={STEPS.length}
      progressLabel={currentStep.title}
      preview={<OnboardingPreview draft={draft} />}
      footer={
        <WizardFooter
          isFirst={stepIndex === 0}
          isLast={stepIndex === STEPS.length - 1}
          isOptional={stepIndex === 1 || stepIndex === 2}
          onBack={handleBack}
          onSkip={() => setStepIndex((current) => Math.min(STEPS.length - 1, current + 1))}
          onNext={handleNext}
        />
      }
    >
      <div className="flex flex-col gap-6">
        <StepNav stepIndex={stepIndex} />

        <div className="flex flex-col gap-2">
          <h1 ref={headingRef} tabIndex={-1} className="type-headline text-foreground outline-none">
            {currentStep.title}
          </h1>
          <p className="type-body prose-measure text-muted-foreground">{currentStep.description}</p>
        </div>

        {stepIndex === 0 && (
          <IdentityStep
            draft={draft}
            nameError={nameError}
            onChange={updateDraft}
            onClearError={() => setNameError(undefined)}
          />
        )}
        {stepIndex === 1 && (
          <DataSetupStep
            value={draft.dataSetup}
            onChange={(next) => updateDraft({ dataSetup: next })}
          />
        )}
        {stepIndex === 2 && <InvitesStep draft={draft} onChange={updateDraft} />}
        {stepIndex === 3 && <SummaryStep draft={draft} />}
      </div>
    </OnboardingShell>
  )
}
