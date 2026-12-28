'use client'

import { DotsThreeIcon, PencilSimpleIcon, TrashIcon } from '@phosphor-icons/react'
import { cn } from 'cn'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'

type TableRowActionMenuItem = {
  label: string
  onSelect: () => void
  variant?: 'default' | 'destructive'
}

type TableRowActionsProps = {
  rowLabel: string
  onEdit?: () => void
  onDelete?: () => void
  moreActions?: TableRowActionMenuItem[]
  onMore?: () => void
  className?: string
}

function TableRowActions({
  rowLabel,
  onEdit,
  onDelete,
  moreActions,
  onMore,
  className
}: TableRowActionsProps) {
  const hasMoreMenu = Boolean(moreActions && moreActions.length > 0)
  if (!onEdit && !onDelete && !hasMoreMenu && !onMore) return null

  return (
    <div
      data-slot="table-row-actions"
      className={cn('inline-flex items-center justify-end gap-0.5', className)}
    >
      {onEdit && (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`Edit ${rowLabel}`}
          onClick={onEdit}
          className="size-8 text-icon-primary hover:bg-primary/10 hover:text-icon-primary"
        >
          <PencilSimpleIcon aria-hidden="true" />
        </Button>
      )}
      {onDelete && (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`Hapus ${rowLabel}`}
          onClick={onDelete}
          className="size-8 text-icon-primary hover:bg-destructive/10 hover:text-destructive"
        >
          <TrashIcon aria-hidden="true" />
        </Button>
      )}
      {hasMoreMenu ? (
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Aksi lainnya untuk ${rowLabel}`}
                className="size-8 text-icon-primary hover:bg-accent hover:text-foreground"
              />
            }
          >
            <DotsThreeIcon aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuGroup>
              {moreActions?.map((item) => (
                <DropdownMenuItem key={item.label} variant={item.variant} onClick={item.onSelect}>
                  {item.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : onMore ? (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`Aksi lainnya untuk ${rowLabel}`}
          onClick={onMore}
          className="size-8 text-icon-primary hover:bg-accent hover:text-foreground"
        >
          <DotsThreeIcon aria-hidden="true" />
        </Button>
      ) : null}
    </div>
  )
}

export { TableRowActions, type TableRowActionMenuItem, type TableRowActionsProps }
