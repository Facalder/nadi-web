'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'

export function DeleteWorkspaceDialog(props: {
  open: boolean
  workspaceName: string
  pending: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}) {
  const [typedName, setTypedName] = useState('')
  const matches = typedName.trim() === props.workspaceName.trim()

  function handleOpenChange(next: boolean) {
    if (!next) setTypedName('')
    props.onOpenChange(next)
  }

  return (
    <Dialog open={props.open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Hapus {props.workspaceName}?</DialogTitle>
          <DialogDescription>
            Seluruh karyawan langsung kehilangan akses ke toko ini. Ketik nama toko untuk
            melanjutkan.
          </DialogDescription>
        </DialogHeader>
        <Field className="px-5 pb-5">
          <FieldLabel htmlFor="confirm-ws-delete">Ketik nama toko</FieldLabel>
          <Input
            id="confirm-ws-delete"
            name="confirmWorkspaceName"
            autoComplete="off"
            placeholder={`Ketik "${props.workspaceName}"…`}
            value={typedName}
            onChange={(e) => setTypedName(e.target.value)}
          />
          <FieldDescription>
            Harus persis sama:{' '}
            <span className="font-medium text-foreground">{props.workspaceName}</span>
          </FieldDescription>
        </Field>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={props.pending}
            onClick={() => handleOpenChange(false)}
          >
            Batal
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={!matches || props.pending}
            onClick={props.onConfirm}
          >
            {props.pending ? 'Menghapus…' : 'Ya, Hapus Toko'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
