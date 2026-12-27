'use client'

import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldLabel, FieldSet, FieldLegend } from '@/components/ui/field'
import { useOptionGroupsQuery } from '../hooks/use-option-groups'

export function ProductOptionsField({
  value,
  onChange
}: {
  value: readonly string[]
  onChange: (next: string[]) => void
}) {
  const query = useOptionGroupsQuery()
  const groups = query.data ?? []
  return (
    <FieldSet className="flex flex-col gap-2.5">
      <FieldLegend variant="label" className="mb-2 text-sm font-medium">
        Pilihan menu (opsional)
      </FieldLegend>
      {groups.map((group) => (
        <Field key={group.id} orientation="horizontal">
          <Checkbox
            id={`group-${group.id}`}
            name="optionGroupIds"
            checked={value.includes(group.id)}
            onCheckedChange={(checked) =>
              onChange(
                checked ? [...value, group.id] : value.filter((groupId) => groupId !== group.id)
              )
            }
          />
          <FieldLabel htmlFor={`group-${group.id}`}>{group.name}</FieldLabel>
        </Field>
      ))}
      {groups.length === 0 && (
        <p className="text-sm text-muted-foreground">
          {query.isPending
            ? 'Memuat pilihan…'
            : query.isError
              ? 'Pilihan menu gagal dimuat. Muat ulang halaman ini.'
              : 'Belum ada pilihan. Buat Ukuran atau Topping di halaman Pilihan Menu.'}
        </p>
      )}
    </FieldSet>
  )
}
