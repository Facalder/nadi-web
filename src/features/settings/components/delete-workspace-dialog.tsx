'use client'

import { useEffect, useState } from 'react'
import { useForm } from '@tanstack/react-form'
import { WarningCircleIcon } from '@phosphor-icons/react'
import { REGEXP_ONLY_DIGITS } from 'input-otp'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { getPublicEnv } from '@/shared/env'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { InputOTP, InputOTPGroup, InputOTPSeparator, InputOTPSlot } from '@/components/ui/input-otp'
import { normalizeOperationalError } from '@/shared/api-error'
import { deleteWorkspaceSchema } from '@/shared/ops-schemas'
import { useDeleteWorkspace, useRequestDeletionCode } from '../hooks/use-workspace-deletion'

const CODE_SLOTS = [0, 1, 2, 3, 4, 5] as const

type BodyProps = {
  workspaceName: string
  onCancel: () => void
  onDeleted: () => void
}

function useCountdown() {
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    if (seconds <= 0) return
    const timer = window.setTimeout(() => setSeconds((value) => value - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [seconds])
  return [seconds, setSeconds] as const
}

function useDeleteFlow(onDeleted: () => void) {
  const request = useRequestDeletionCode()
  const remove = useDeleteWorkspace()
  const [step, setStep] = useState<'name' | 'code'>('name')
  const [seconds, setSeconds] = useCountdown()
  const form = useForm({
    defaultValues: { workspaceName: '', code: '' },
    validators: { onSubmit: deleteWorkspaceSchema },
    onSubmit: ({ value }) => remove.mutateAsync(value).then(onDeleted, () => undefined)
  })

  function sendCode() {
    remove.reset()
    request.mutate(undefined, {
      onSuccess: (result) => {
        form.setFieldValue('code', '')
        setStep('code')
        setSeconds(result.resendInSeconds)
      },
      onError: (error) => {
        if (normalizeOperationalError(error).status !== 429) return
        setStep('code')
        setSeconds(getPublicEnv().NEXT_PUBLIC_OTP_RESEND_COOLDOWN_SECONDS)
      }
    })
  }

  const failure = [remove.error, request.error]
    .filter((error) => error !== null)
    .map((error) => normalizeOperationalError(error))
    .find((error) => error.status !== 429)

  return { form, step, seconds, sendCode, request, remove, message: failure?.message }
}

type Flow = ReturnType<typeof useDeleteFlow>

function NameStep({ flow, workspaceName }: { flow: Flow; workspaceName: string }) {
  return (
    <flow.form.Field name="workspaceName">
      {(field) => (
        <Field>
          <FieldLabel htmlFor="confirm-ws-delete">Ketik nama toko</FieldLabel>
          <Input
            id="confirm-ws-delete"
            name={field.name}
            autoComplete="off"
            placeholder={`Ketik "${workspaceName}"…`}
            value={field.state.value}
            onChange={(event) => field.handleChange(event.target.value)}
          />
          <FieldDescription>
            Harus persis sama: <span className="font-medium text-foreground">{workspaceName}</span>
          </FieldDescription>
        </Field>
      )}
    </flow.form.Field>
  )
}

function CodeStep({ flow }: { flow: Flow }) {
  return (
    <flow.form.Field name="code">
      {(field) => (
        <Field data-invalid={flow.remove.isError ? 'true' : undefined}>
          <FieldLabel htmlFor="delete-ws-code">Kode 6 angka</FieldLabel>
          <InputOTP
            id="delete-ws-code"
            name={field.name}
            autoFocus
            maxLength={CODE_SLOTS.length}
            pattern={REGEXP_ONLY_DIGITS}
            inputMode="numeric"
            autoComplete="one-time-code"
            fullWidth
            containerClassName="justify-center"
            aria-invalid={flow.remove.isError ? 'true' : undefined}
            value={field.state.value}
            onChange={(value) => {
              flow.remove.reset()
              field.handleChange(value)
            }}
          >
            <InputOTPGroup>
              {CODE_SLOTS.slice(0, 3).map((index) => (
                <InputOTPSlot key={index} index={index} />
              ))}
            </InputOTPGroup>
            <InputOTPSeparator />
            <InputOTPGroup>
              {CODE_SLOTS.slice(3, 6).map((index) => (
                <InputOTPSlot key={index} index={index} />
              ))}
            </InputOTPGroup>
          </InputOTP>
          <Button
            type="button"
            variant="ghost"
            className="self-center"
            disabled={flow.seconds > 0 || flow.request.isPending}
            onClick={flow.sendCode}
          >
            {flow.seconds > 0 ? `Kirim ulang dalam ${flow.seconds} detik` : 'Kirim ulang kode'}
          </Button>
        </Field>
      )}
    </flow.form.Field>
  )
}

function SubmitButton({ flow, workspaceName }: { flow: Flow; workspaceName: string }) {
  return (
    <flow.form.Subscribe selector={(state) => state.values}>
      {(values) =>
        flow.step === 'name' ? (
          <Button
            type="submit"
            disabled={
              values.workspaceName.trim() !== workspaceName.trim() || flow.request.isPending
            }
          >
            {flow.request.isPending ? 'Mengirim…' : 'Kirim Kode ke Email'}
          </Button>
        ) : (
          <Button
            type="submit"
            variant="destructive"
            disabled={
              !deleteWorkspaceSchema.shape.code.safeParse(values.code).success ||
              flow.remove.isPending
            }
          >
            {flow.remove.isPending ? 'Menghapus…' : 'Hapus Toko'}
          </Button>
        )
      }
    </flow.form.Subscribe>
  )
}

function DeleteWorkspaceBody({ workspaceName, onCancel, onDeleted }: BodyProps) {
  const flow = useDeleteFlow(onDeleted)
  const sentTo = flow.request.data?.sentTo

  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(event) => {
        event.preventDefault()
        if (flow.step === 'code') void flow.form.handleSubmit()
        else if (flow.form.state.values.workspaceName.trim() === workspaceName.trim()) {
          flow.sendCode()
        }
      }}
    >
      <DialogHeader>
        <DialogTitle>Hapus {workspaceName}?</DialogTitle>
        <DialogDescription>
          {flow.step === 'name'
            ? `Karyawan langsung tidak bisa membuka toko ini. Kamu bisa memulihkannya dalam ${getPublicEnv().NEXT_PUBLIC_TRASH_RETENTION_DAYS} hari.`
            : sentTo
              ? `Kode sudah dikirim ke ${sentTo}. Berlaku 10 menit.`
              : 'Cek email kamu. Kode yang sudah dikirim masih berlaku.'}
        </DialogDescription>
      </DialogHeader>
      <DialogBody>
        {flow.message && (
          <Alert variant="destructive" role="alert">
            <WarningCircleIcon aria-hidden="true" />
            <AlertTitle>Belum berhasil</AlertTitle>
            <AlertDescription>{flow.message}</AlertDescription>
          </Alert>
        )}
        {flow.step === 'name' ? (
          <NameStep flow={flow} workspaceName={workspaceName} />
        ) : (
          <CodeStep flow={flow} />
        )}
      </DialogBody>
      <DialogFooter>
        <Button type="button" variant="outline" disabled={flow.remove.isPending} onClick={onCancel}>
          Batal
        </Button>
        <SubmitButton flow={flow} workspaceName={workspaceName} />
      </DialogFooter>
    </form>
  )
}

export function DeleteWorkspaceDialog(props: {
  open: boolean
  workspaceName: string
  onOpenChange: (open: boolean) => void
  onDeleted: () => void
}) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DeleteWorkspaceBody
          workspaceName={props.workspaceName}
          onCancel={() => props.onOpenChange(false)}
          onDeleted={props.onDeleted}
        />
      </DialogContent>
    </Dialog>
  )
}
