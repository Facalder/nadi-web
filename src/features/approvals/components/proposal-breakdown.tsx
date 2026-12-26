import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table'
import { cn } from 'cn'
import type { ProposalItem } from '../types'
import { ProposalDetails } from './proposal-details'
import { buildProposalTables } from './proposal-tables'

export function ProposalBreakdown({
  item
}: {
  item: Pick<ProposalItem, 'actionType' | 'proposedPayload' | 'customerName'>
}) {
  const tables = buildProposalTables(item)
  if (tables.length === 0) return <ProposalDetails item={item} />
  return (
    <div className="flex min-w-0 flex-col gap-3">
      {tables.map((table) => (
        <section key={table.title} className="flex min-w-0 flex-col gap-1">
          <h4 className="text-xs font-medium text-muted-foreground">{table.title}</h4>
          <Table aria-label={table.title}>
            <TableHeader>
              <TableRow>
                {table.columns.map((column) => (
                  <TableHead key={column} resizable={false} className="h-9 px-2.5 text-xs">
                    {column}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {table.rows.map((row, rowIndex) => (
                <TableRow key={`${row.join('|')}-${rowIndex}`}>
                  {row.map((cell, cellIndex) => (
                    <TableCell
                      key={table.columns[cellIndex]}
                      className={cn(
                        'type-numeric max-w-52 px-2.5 py-2 text-xs whitespace-normal',
                        cell.includes('://') && 'min-w-36 wrap-anywhere'
                      )}
                    >
                      {cell}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {table.footer && (
            <p className="type-numeric text-right text-xs font-semibold text-foreground">
              {table.footer}
            </p>
          )}
        </section>
      ))}
    </div>
  )
}
