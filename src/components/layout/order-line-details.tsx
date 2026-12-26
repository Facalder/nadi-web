import type { MenuOptionSnapshot } from '@/shared/menu-options'

export function OrderLineDetails({
  options,
  note
}: {
  options: readonly Pick<MenuOptionSnapshot, 'name'>[]
  note: string | null
}) {
  if (options.length === 0 && !note) return null
  return (
    <span className="block text-xs break-words text-muted-foreground">
      {options.map((option) => option.name).join(', ')}
      {note && <span className="block text-foreground">Catatan: {note}</span>}
    </span>
  )
}
