'use client'

import { useState } from 'react'
import { useForm } from '@tanstack/react-form'
import { PaperPlaneTiltIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle
} from '@/components/ui/card'
import { FieldGroup } from '@/components/ui/field'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useUnloadWarning } from '@/hooks/use-unload-warning'
import { focusFirstInvalidField, getFirstFieldError } from '@/lib/form-helpers'
import { broadcastContentSchema } from '@/shared/broadcast-schemas'
import { formatNumberId } from '@/shared/format'
import { createRandomUuid } from '@/shared/random-id'
import { useAdminControlsQuery } from '../hooks/use-admin'
import { useBroadcastMutations } from '../hooks/use-broadcasts'
import type { BroadcastContentInput, BroadcastKind } from '../types'
import { KindSelector, MessageField, SubjectField } from './admin-broadcast-fields'
import { AdminBroadcastPreview } from './admin-broadcast-preview'
import { AdminBroadcastSendDialog } from './admin-broadcast-send-dialog'
import { buildMaintenanceDraft, templateForKind } from './broadcast-copy'

const EMPTY_BROADCAST: BroadcastContentInput = { kind: 'maintenance', subject: '', message: '' }

function ComposerFooter({
  dirty,
  recipientCount,
  testPending,
  sendPending,
  onTest
}: {
  dirty: boolean
  recipientCount: number
  testPending: boolean
  sendPending: boolean
  onTest: () => void
}) {
  useUnloadWarning(dirty)
  return (
    <CardFooter className="flex-wrap justify-end gap-2.5">
      <Button type="button" variant="outline" disabled={testPending} onClick={onTest}>
        {testPending ? 'Mengirim uji…' : 'Kirim Uji ke Emailku'}
      </Button>
      <Button type="submit" disabled={sendPending || recipientCount === 0}>
        <PaperPlaneTiltIcon data-icon="inline-start" aria-hidden="true" />
        <span>Kirim ke {formatNumberId(recipientCount)} Pemilik</span>
      </Button>
    </CardFooter>
  )
}

function ComposerHeader({
  tab,
  onTabChange
}: {
  tab: 'write' | 'preview'
  onTabChange: (next: 'write' | 'preview') => void
}) {
  return (
    <CardHeader>
      <CardTitle>Tulis Email</CardTitle>
      <CardDescription>Pilih jenis kabar, tulis pesan, lalu cek pratinjaunya.</CardDescription>
      <CardAction>
        <Tabs value={tab} onValueChange={(next) => onTabChange(next as 'write' | 'preview')}>
          <TabsList aria-label="Mode editor email">
            <TabsTrigger value="write">Tulis</TabsTrigger>
            <TabsTrigger value="preview">Pratinjau</TabsTrigger>
          </TabsList>
        </Tabs>
      </CardAction>
    </CardHeader>
  )
}

function useBroadcastComposerForm({
  initialContent,
  onInvalid,
  onTest,
  onConfirmSend
}: {
  initialContent?: BroadcastContentInput
  onInvalid: () => void
  onTest: (content: BroadcastContentInput) => void
  onConfirmSend: (content: BroadcastContentInput) => void
}) {
  return useForm({
    defaultValues: initialContent ?? EMPTY_BROADCAST,
    validators: { onChange: broadcastContentSchema, onSubmit: broadcastContentSchema },
    onSubmitMeta: { test: false },
    onSubmitInvalid: ({ formApi }) => {
      onInvalid()
      focusFirstInvalidField(
        (['subject', 'message'] as const).map((name) => ({
          id: `broadcast-${name}`,
          errors: formApi.getFieldMeta(name)?.errors ?? []
        }))
      )
    },
    onSubmit: ({ value, meta }) => {
      const content = broadcastContentSchema.parse(value)
      if (meta.test) onTest(content)
      else onConfirmSend(content)
    }
  })
}

function ComposerFields({
  form,
  audience,
  hasSchedule,
  onFillTemplate
}: {
  form: ReturnType<typeof useBroadcastComposerForm>
  audience: Record<BroadcastKind, number>
  hasSchedule: boolean
  onFillTemplate: (kind: BroadcastKind) => void
}) {
  return (
    <FieldGroup className="gap-5">
      <form.Field name="kind">
        {(field) => (
          <KindSelector
            value={field.state.value}
            audience={audience}
            hasSchedule={hasSchedule}
            onChange={field.handleChange}
            onFillTemplate={() => onFillTemplate(field.state.value)}
          />
        )}
      </form.Field>
      <form.Field name="subject">
        {(field) => (
          <SubjectField
            value={field.state.value}
            error={getFirstFieldError(
              field.state.meta.errors,
              field.state.meta.isBlurred || form.state.submissionAttempts > 0
            )}
            onBlur={field.handleBlur}
            onChange={field.handleChange}
          />
        )}
      </form.Field>
      <form.Field name="message">
        {(field) => (
          <MessageField
            value={field.state.value}
            error={getFirstFieldError(
              field.state.meta.errors,
              field.state.meta.isBlurred || form.state.submissionAttempts > 0
            )}
            onBlur={field.handleBlur}
            onChange={field.handleChange}
          />
        )}
      </form.Field>
    </FieldGroup>
  )
}

export function AdminBroadcastComposer({
  audience,
  initialContent
}: {
  audience: Record<BroadcastKind, number>
  initialContent?: BroadcastContentInput
}) {
  const [broadcastId, setBroadcastId] = useState(() => createRandomUuid())
  const [pendingSend, setPendingSend] = useState<BroadcastContentInput | null>(null)
  const [tab, setTab] = useState<'write' | 'preview'>('write')
  const { sendTest, create } = useBroadcastMutations()
  const controls = useAdminControlsQuery(true).data
  const hasSchedule = Boolean(controls && buildMaintenanceDraft(controls))
  const form = useBroadcastComposerForm({
    initialContent,
    onInvalid: () => setTab('write'),
    onTest: (content) => sendTest.mutate(content),
    onConfirmSend: setPendingSend
  })

  return (
    <Card>
      <form
        method="POST"
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          event.stopPropagation()
          void form.handleSubmit({ test: false })
        }}
      >
        <ComposerHeader tab={tab} onTabChange={setTab} />

        <CardContent>
          {tab === 'preview' ? (
            <form.Subscribe selector={(state) => state.values}>
              {(values) => (
                <AdminBroadcastPreview values={values} recipientCount={audience[values.kind]} />
              )}
            </form.Subscribe>
          ) : (
            <ComposerFields
              form={form}
              audience={audience}
              hasSchedule={hasSchedule}
              onFillTemplate={(kind) => {
                const draft = templateForKind(kind, controls)
                form.setFieldValue('subject', draft.subject)
                form.setFieldValue('message', draft.message)
              }}
            />
          )}
        </CardContent>

        <form.Subscribe selector={(state) => state.values}>
          {(values) => (
            <ComposerFooter
              dirty={Boolean(values.subject || values.message)}
              recipientCount={audience[values.kind]}
              testPending={sendTest.isPending}
              sendPending={create.isPending}
              onTest={() => void form.handleSubmit({ test: true })}
            />
          )}
        </form.Subscribe>
      </form>
      <AdminBroadcastSendDialog
        open={Boolean(pendingSend)}
        pending={create.isPending}
        subject={pendingSend?.subject ?? ''}
        recipientCount={pendingSend ? audience[pendingSend.kind] : 0}
        onOpenChange={(next) => {
          if (!next) setPendingSend(null)
        }}
        onConfirm={(currentPassword) => {
          if (!pendingSend) return
          create.mutate(
            { ...pendingSend, id: broadcastId, currentPassword },
            {
              onSuccess: () => {
                setPendingSend(null)
                setBroadcastId(createRandomUuid())
                setTab('write')
                form.reset(EMPTY_BROADCAST)
              }
            }
          )
        }}
      />
    </Card>
  )
}
