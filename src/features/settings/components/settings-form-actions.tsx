import { Button } from '@/components/ui/button'
import { CardFooter } from '@/components/ui/card'
import { UnsavedChangesGuard } from './unsaved-changes-guard'

export function SettingsFormActions({
  dirty,
  pending,
  label,
  onReset
}: {
  dirty: boolean
  pending: boolean
  label: string
  onReset: () => void
}) {
  return (
    <CardFooter className="justify-end gap-2">
      {dirty && (
        <Button type="button" variant="ghost" disabled={pending} onClick={onReset}>
          Batalkan
        </Button>
      )}
      <Button type="submit" disabled={!dirty || pending}>
        {pending ? 'Menyimpan…' : label}
      </Button>
      <UnsavedChangesGuard dirty={dirty} />
    </CardFooter>
  )
}
