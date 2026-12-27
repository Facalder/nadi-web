import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { TableCell, TableRow, TableRowActions } from '@/components/ui/table'
import type { MemberRow } from './table-data'

export type VisibleCols = {
  role: boolean
  branch: boolean
  status: boolean
  joinedAt: boolean
}

const ROLES: MemberRow['role'][] = ['Owner', 'Admin', 'Supervisor', 'Kasir']
const BRANCH_BADGE_MAP: Record<string, string> = {
  'Jakarta Pusat':
    'border-primary/20 bg-primary/[0.06] text-primary dark:border-primary/30 dark:bg-primary/15 dark:text-[#7daeff]',
  'Surabaya Timur':
    'border-amber-500/25 bg-amber-500/[0.08] text-amber-700 dark:border-amber-400/30 dark:bg-amber-400/15 dark:text-amber-300',
  'Kantor Pusat': 'border-border bg-muted text-foreground dark:bg-popover'
}

export function RoleFilterContent({
  selectedRoles,
  onToggleRole
}: {
  selectedRoles: string[]
  onToggleRole: (role: string) => void
}) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-medium text-muted-foreground">Filter Peran</span>
      {ROLES.map((role) => (
        <Label key={role} className="cursor-pointer py-0.5 text-sm font-normal">
          <Checkbox
            checked={selectedRoles.includes(role)}
            onCheckedChange={() => onToggleRole(role)}
          />
          <span>{role}</span>
        </Label>
      ))}
    </div>
  )
}

export function MemberTableRow({
  row,
  visibleCols,
  onEdit,
  onDelete,
  onFeedback
}: {
  row: MemberRow
  visibleCols: VisibleCols
  onEdit: () => void
  onDelete: () => void
  onFeedback: (message: string) => void
}) {
  return (
    <TableRow onRowClick={onEdit}>
      <TableCell>
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-2">
            <span className="font-medium text-foreground">{row.name}</span>
            <code className="type-mono rounded-md border border-border bg-muted/60 px-1.5 py-0.5 text-xs text-foreground">
              {row.code}
            </code>
          </div>
          <span className="text-xs text-muted-foreground">{row.email}</span>
        </div>
      </TableCell>
      {visibleCols.role && (
        <TableCell>
          <Badge
            variant={
              row.role === 'Owner'
                ? 'default'
                : row.role === 'Admin' || row.role === 'Supervisor'
                  ? 'secondary'
                  : 'outline'
            }
            className={
              row.role === 'Supervisor'
                ? 'border border-primary/20 bg-primary/[0.06] text-primary dark:bg-primary/15 dark:text-[#7daeff]'
                : undefined
            }
          >
            {row.role}
          </Badge>
        </TableCell>
      )}
      {visibleCols.branch && (
        <TableCell>
          <Badge
            variant="outline"
            className={BRANCH_BADGE_MAP[row.branch] ?? 'border-border bg-popover'}
          >
            {row.branch}
          </Badge>
        </TableCell>
      )}
      {visibleCols.status && (
        <TableCell>
          <Badge
            variant="outline"
            className={
              row.status === 'Aktif'
                ? 'border-emerald-500/20 bg-emerald-500/[0.08] text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-400/15 dark:text-emerald-300'
                : 'border-border bg-muted/50 text-muted-foreground'
            }
          >
            <span
              aria-hidden="true"
              className={
                row.status === 'Aktif'
                  ? 'size-1.5 rounded-full bg-emerald-500'
                  : 'size-1.5 rounded-full bg-muted-foreground/60'
              }
            />
            <span>{row.status}</span>
          </Badge>
        </TableCell>
      )}
      {visibleCols.joinedAt && (
        <TableCell className="text-muted-foreground">{row.joinedAt}</TableCell>
      )}
      <TableCell className="text-right">
        <TableRowActions
          rowLabel={row.name}
          onEdit={onEdit}
          onDelete={onDelete}
          moreActions={[
            {
              label: 'Lihat Detail',
              onSelect: () => onFeedback(`Menampilkan detail ${row.name}.`)
            },
            {
              label: 'Reset Sesi',
              onSelect: () => onFeedback(`Sesi ${row.name} dijadwalkan reset.`)
            },
            {
              label: 'Nonaktifkan Akun',
              variant: 'destructive',
              onSelect: () => onFeedback(`Status ${row.name} ditandai nonaktif.`)
            }
          ]}
        />
      </TableCell>
    </TableRow>
  )
}
