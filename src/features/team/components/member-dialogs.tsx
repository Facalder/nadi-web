'use client'

import { ConfirmActionDialog } from '@/components/layout/state-views'
import { getPublicEnv } from '@/shared/env'
import { isSubsetPermissions, type Permission } from '@/shared/permissions'
import type { useRolesQuery, useTeamMutations } from '../hooks/use-team'
import type { MemberItem } from '../types'
import {
  CredentialSummaryDialog,
  ResetMemberPasswordDialog,
  type ProvisionedCredentials
} from './member-credentials-dialogs'
import { EditMemberSheet } from './member-edit-sheet'
import { AddMemberSheet } from './member-form-sheets'

export function MemberDialogs(props: {
  open: boolean
  setOpen: (v: boolean) => void
  editing: MemberItem | null
  setEditing: (m: MemberItem | null) => void
  createdCreds: ProvisionedCredentials | null
  setCreatedCreds: (c: ProvisionedCredentials | null) => void
  resetTarget: MemberItem | null
  setResetTarget: (m: MemberItem | null) => void
  deleting: MemberItem | null
  setDeleting: (m: MemberItem | null) => void
  roles: NonNullable<ReturnType<typeof useRolesQuery>['data']>
  actorUserId: string
  actorPermissions: readonly Permission[]
  actorIsOwner: boolean
  mutations: ReturnType<typeof useTeamMutations>
}) {
  const { resetTarget, deleting, mutations } = props
  const assignableRoles = props.roles.filter((role) => {
    if (role.systemKey === 'owner') return props.actorIsOwner
    return props.actorIsOwner || isSubsetPermissions(role.permissions, props.actorPermissions)
  })
  return (
    <>
      <AddMemberSheet
        open={props.open}
        onOpenChange={props.setOpen}
        roles={assignableRoles}
        pending={mutations.addMember.isPending}
        onAdd={(p) => mutations.addMember.mutateAsync(p)}
        onCreated={props.setCreatedCreds}
      />
      <CredentialSummaryDialog
        credentials={props.createdCreds}
        onClose={() => props.setCreatedCreds(null)}
      />
      <EditMemberSheet
        member={props.editing}
        roles={assignableRoles}
        actorUserId={props.actorUserId}
        actorPermissions={props.actorPermissions}
        actorIsOwner={props.actorIsOwner}
        pending={mutations.updateMember.isPending}
        onClose={() => props.setEditing(null)}
        onSave={async (memberId, payload) => {
          await mutations.updateMember.mutateAsync({ memberId, ...payload })
        }}
      />
      <ResetMemberPasswordDialog
        open={Boolean(resetTarget)}
        memberName={resetTarget?.name ?? 'karyawan'}
        pending={mutations.resetPassword.isPending}
        onOpenChange={(n) => !n && props.setResetTarget(null)}
        onReset={async (password) => {
          if (!resetTarget) return
          await mutations.resetPassword.mutateAsync({
            memberId: resetTarget.id,
            temporaryPassword: password
          })
        }}
      />
      <ConfirmActionDialog
        open={Boolean(deleting)}
        onOpenChange={(n) => !n && props.setDeleting(null)}
        title="Pindahkan karyawan ke Sampah?"
        description={`Akses masuk dihentikan dan data dapat dikembalikan dalam ${getPublicEnv().NEXT_PUBLIC_TRASH_RETENTION_DAYS} hari.`}
        confirmLabel="Pindahkan ke Sampah"
        destructive
        pending={mutations.removeMember.isPending}
        onConfirm={() => {
          if (!deleting) return
          mutations.removeMember.mutate(deleting.id, { onSuccess: () => props.setDeleting(null) })
        }}
      />
    </>
  )
}
