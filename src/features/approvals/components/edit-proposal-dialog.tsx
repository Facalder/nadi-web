'use client'

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import type { ProposalItem } from '../types'
import { MessageEditForm, OrderEditForm, PriceEditForm, PromoEditForm } from './edit-proposal-forms'
import { editableKind } from './proposal-payload'
import { StarterSeedEditForm } from './starter-seed-edit-form'

const FORMS = {
  order: OrderEditForm,
  price: PriceEditForm,
  promo: PromoEditForm,
  message: MessageEditForm,
  starter_seed: StarterSeedEditForm
}

export function EditProposalDialog({
  target,
  pending,
  onClose,
  onSave
}: {
  target: ProposalItem | null
  pending: boolean
  onClose: () => void
  onSave: (modifiedPayload: Record<string, unknown>) => void
}) {
  const kind = target ? editableKind(target) : null
  const EditForm = kind ? FORMS[kind] : null

  return (
    <Dialog
      open={Boolean(EditForm)}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent
        className={
          kind === 'starter_seed'
            ? 'max-h-[85dvh] overflow-y-auto sm:max-w-xl'
            : 'max-h-[85dvh] overflow-y-auto sm:max-w-md'
        }
      >
        <DialogHeader>
          <DialogTitle>Ubah sebelum setuju</DialogTitle>
          <DialogDescription>{target?.title}</DialogDescription>
        </DialogHeader>
        {target && EditForm && (
          <EditForm
            key={target.id}
            item={target}
            pending={pending}
            onCancel={onClose}
            onSave={onSave}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
