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
  return (
    <div
      data-slot="table-row-actions"
      className={cn('flex items-center justify-end gap-0.5', className)}
    >
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={`Edit ${rowLabel}`}
        disabled={!onEdit}
        onClick={onEdit}
        className="text-primary hover:bg-primary/10 hover:text-primary disabled:opacity-35 dark:text-[#6699FF]"
      >
        <PencilSimpleIcon aria-hidden="true" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={`Hapus ${rowLabel}`}
        disabled={!onDelete}
        onClick={onDelete}
        className="text-primary hover:bg-destructive/10 hover:text-destructive disabled:opacity-35 dark:text-[#6699FF] dark:hover:text-destructive"
      >
        <TrashIcon aria-hidden="true" />
      </Button>
      {moreActions && moreActions.length > 0 ? (
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Aksi lainnya untuk ${rowLabel}`}
                className="text-primary hover:bg-accent hover:text-foreground dark:text-[#6699FF] dark:hover:text-foreground"
              />
            }
          >
            <DotsThreeIcon aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuGroup>
              {moreActions.map((item) => (
                <DropdownMenuItem key={item.label} variant={item.variant} onClick={item.onSelect}>
                  {item.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`Aksi lainnya untuk ${rowLabel}`}
          disabled={!onMore}
          onClick={onMore}
          className="text-primary hover:bg-accent hover:text-foreground disabled:opacity-35 dark:text-[#6699FF] dark:hover:text-foreground"
        >
          <DotsThreeIcon aria-hidden="true" />
        </Button>
      )}
    </div>
  )
}

export { TableRowActions, type TableRowActionMenuItem, type TableRowActionsProps }
