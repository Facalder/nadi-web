'use client'

import * as React from 'react'
import { Select as SelectPrimitive } from '@base-ui/react/select'
import { cn } from 'cn'
import { CaretDownIcon, CheckIcon, CaretUpIcon } from '@phosphor-icons/react'

const SELECT_ITEM_TAG = 'SelectItem'

function isSelectItemElement(
  node: React.ReactNode
): node is React.ReactElement<{ value?: unknown; children?: React.ReactNode }> {
  if (!React.isValidElement<{ value?: unknown; children?: React.ReactNode }>(node)) return false
  return (
    node.type === SelectItem ||
    (typeof node.type === 'function' &&
      (node.type as { displayName?: string }).displayName === SELECT_ITEM_TAG)
  )
}

function collectSelectItems(nodes: React.ReactNode, map: Record<string, React.ReactNode>): void {
  React.Children.forEach(nodes, (node) => {
    if (!React.isValidElement(node)) return
    const props = node.props as { value?: unknown; children?: React.ReactNode }
    if (
      isSelectItemElement(node) &&
      typeof props.value === 'string' &&
      props.children !== undefined
    ) {
      map[props.value] = props.children
      return
    }
    if (props.children !== undefined) {
      collectSelectItems(props.children, map)
    }
  })
}

function hasSelectItem(nodes: React.ReactNode): boolean {
  return React.Children.toArray(nodes).some((node) => {
    if (!React.isValidElement<{ children?: React.ReactNode }>(node)) return false
    return isSelectItemElement(node) || hasSelectItem(node.props.children)
  })
}

function Select<Value, Multiple extends boolean | undefined = false>({
  items,
  value,
  children,
  ...props
}: SelectPrimitive.Root.Props<Value, Multiple>) {
  const autoItems = React.useMemo(() => {
    if (items) return undefined
    const map: Record<string, React.ReactNode> = {}
    collectSelectItems(children, map)
    return Object.keys(map).length > 0 ? map : undefined
  }, [items, children])

  const resolvedItems = items ?? autoItems
  const normalizedValue = React.useMemo(() => {
    if (typeof value !== 'string') return value
    const hasExactItem =
      resolvedItems && !Array.isArray(resolvedItems) && Object.hasOwn(resolvedItems, value)
    if (hasExactItem) return value
    if (value === '' || /^__.*__$/.test(value)) return null
    return value
  }, [value, resolvedItems])

  return (
    <SelectPrimitive.Root
      items={resolvedItems}
      {...(value !== undefined ? { value: normalizedValue } : {})}
      {...props}
    >
      {children}
    </SelectPrimitive.Root>
  )
}

function SelectGroup({ className, ...props }: SelectPrimitive.Group.Props) {
  return (
    <SelectPrimitive.Group
      data-slot="select-group"
      className={cn('scroll-my-1 p-1.5', className)}
      {...props}
    />
  )
}

function SelectValue({ className, ...props }: SelectPrimitive.Value.Props) {
  return (
    <SelectPrimitive.Value
      data-slot="select-value"
      className={cn('flex flex-1 text-left', className)}
      {...props}
    />
  )
}

function SelectTrigger({
  className,
  size = 'default',
  children,
  ...props
}: SelectPrimitive.Trigger.Props & {
  size?: 'sm' | 'default' | 'lg'
}) {
  return (
    <SelectPrimitive.Trigger
      data-slot="select-trigger"
      data-size={size}
      className={cn(
        "flex w-fit items-center justify-between gap-1.5 rounded-lg border border-input bg-[var(--control-bg)] bg-clip-padding px-3 py-2 text-sm whitespace-nowrap inset-shadow-btn-surface transition-[color,background-color,border-color,box-shadow] duration-150 outline-none hover:border-foreground/20 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-[3px] aria-invalid:ring-destructive/20 data-placeholder:text-muted-foreground data-[size=default]:h-9 data-[size=lg]:h-11 data-[size=sm]:h-8 *:data-[slot=select-value]:line-clamp-1 *:data-[slot=select-value]:flex *:data-[slot=select-value]:items-center *:data-[slot=select-value]:gap-1.5 dark:hover:border-white/25 dark:hover:bg-white/[0.07] dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className
      )}
      {...props}
    >
      {children}
      <SelectPrimitive.Icon
        render={<CaretDownIcon className="pointer-events-none size-4 text-muted-foreground" />}
      />
    </SelectPrimitive.Trigger>
  )
}

function SelectContent({
  className,
  children,
  side = 'bottom',
  sideOffset = 6,
  align = 'center',
  alignOffset = 0,
  alignItemWithTrigger = true,
  emptyMessage = 'Belum ada pilihan.',
  ...props
}: SelectPrimitive.Popup.Props &
  Pick<
    SelectPrimitive.Positioner.Props,
    'align' | 'alignOffset' | 'side' | 'sideOffset' | 'alignItemWithTrigger'
  > & { emptyMessage?: React.ReactNode }) {
  const emptyId = React.useId()
  const isEmpty = !hasSelectItem(children)
  const alignWithTrigger = alignItemWithTrigger && !isEmpty

  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Positioner
        side={side}
        sideOffset={sideOffset}
        align={align}
        alignOffset={alignOffset}
        alignItemWithTrigger={alignWithTrigger}
        className="isolate z-50"
      >
        <SelectPrimitive.Popup
          data-slot="select-content"
          data-align-trigger={alignWithTrigger}
          {...(isEmpty && { role: 'group', 'aria-labelledby': emptyId })}
          className={cn(
            'relative isolate z-50 max-h-(--available-height) w-(--anchor-width) min-w-36 origin-(--transform-origin) overflow-x-hidden overflow-y-auto rounded-xl border border-border bg-popover/75 bg-clip-padding text-popover-foreground inset-shadow-ui-overlay shadow-[var(--shadow-float)] ring-1 ring-white/50 ring-inset transition-[opacity,scale,translate] duration-220 ease-[var(--ease-fluid)] outline-none data-ending-style:scale-[0.96] data-ending-style:opacity-0 data-ending-style:duration-150 data-starting-style:scale-[0.96] data-starting-style:opacity-0 dark:bg-popover/80 dark:shadow-[0_8px_28px_-6px_rgb(0_0_0/0.55)] dark:ring-white/10 data-[align-trigger=false]:data-[side=bottom]:data-ending-style:-translate-y-1 data-[align-trigger=false]:data-[side=bottom]:data-starting-style:-translate-y-1 data-[align-trigger=false]:data-[side=left]:data-ending-style:translate-x-1 data-[align-trigger=false]:data-[side=left]:data-starting-style:translate-x-1 data-[align-trigger=false]:data-[side=right]:data-ending-style:-translate-x-1 data-[align-trigger=false]:data-[side=right]:data-starting-style:-translate-x-1 data-[align-trigger=false]:data-[side=top]:data-ending-style:translate-y-1 data-[align-trigger=false]:data-[side=top]:data-starting-style:translate-y-1 before:pointer-events-none before:absolute before:inset-0 before:-z-1 before:rounded-[inherit] before:backdrop-blur-xl before:backdrop-saturate-150 **:data-[slot$=-item]:focus:bg-accent **:data-[slot$=-item]:data-highlighted:bg-accent **:data-[slot$=-separator]:bg-border/60 **:data-[slot$=-trigger]:focus:bg-accent **:data-[slot$=-trigger]:aria-expanded:bg-accent! **:data-[variant=destructive]:focus:bg-destructive/15! **:data-[variant=destructive]:text-destructive! **:data-[variant=destructive]:**:text-destructive!',
            className
          )}
          {...props}
        >
          <SelectScrollUpButton />
          <SelectPrimitive.List>{isEmpty ? null : children}</SelectPrimitive.List>
          {isEmpty && (
            <p
              id={emptyId}
              data-slot="select-empty"
              className="px-4 py-3 text-sm text-pretty text-muted-foreground"
            >
              {emptyMessage}
            </p>
          )}
          <SelectScrollDownButton />
        </SelectPrimitive.Popup>
      </SelectPrimitive.Positioner>
    </SelectPrimitive.Portal>
  )
}

function SelectLabel({ className, ...props }: SelectPrimitive.GroupLabel.Props) {
  return (
    <SelectPrimitive.GroupLabel
      data-slot="select-label"
      className={cn('px-2.5 py-1.5 text-xs font-medium text-muted-foreground', className)}
      {...props}
    />
  )
}

function SelectItem({ className, children, ...props }: SelectPrimitive.Item.Props) {
  return (
    <SelectPrimitive.Item
      data-slot="select-item"
      className={cn(
        "relative flex w-full cursor-pointer items-center gap-2 rounded-md py-1.5 pr-8 pl-2.5 text-sm outline-hidden select-none focus:bg-accent focus:text-accent-foreground focus:inset-shadow-btn-surface not-data-[variant=destructive]:focus:**:text-accent-foreground data-disabled:pointer-events-none data-disabled:opacity-50 data-highlighted:inset-shadow-btn-surface [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 *:[span]:last:flex *:[span]:last:items-center *:[span]:last:gap-2",
        className
      )}
      {...props}
    >
      <SelectPrimitive.ItemText className="flex flex-1 shrink-0 gap-2 whitespace-nowrap">
        {children}
      </SelectPrimitive.ItemText>
      <SelectPrimitive.ItemIndicator
        render={
          <span className="pointer-events-none absolute right-2 flex size-4 items-center justify-center" />
        }
      >
        <CheckIcon className="pointer-events-none" />
      </SelectPrimitive.ItemIndicator>
    </SelectPrimitive.Item>
  )
}

SelectItem.displayName = SELECT_ITEM_TAG

function SelectSeparator({ className, ...props }: SelectPrimitive.Separator.Props) {
  return (
    <SelectPrimitive.Separator
      data-slot="select-separator"
      className={cn('pointer-events-none -mx-1 my-1 h-px bg-border/50', className)}
      {...props}
    />
  )
}

function SelectScrollUpButton({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.ScrollUpArrow>) {
  return (
    <SelectPrimitive.ScrollUpArrow
      data-slot="select-scroll-up-button"
      className={cn(
        "top-0 z-10 flex w-full cursor-pointer items-center justify-center bg-popover py-1 inset-shadow-ui-surface [&_svg:not([class*='size-'])]:size-4",
        className
      )}
      {...props}
    >
      <CaretUpIcon />
    </SelectPrimitive.ScrollUpArrow>
  )
}

function SelectScrollDownButton({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.ScrollDownArrow>) {
  return (
    <SelectPrimitive.ScrollDownArrow
      data-slot="select-scroll-down-button"
      className={cn(
        "bottom-0 z-10 flex w-full cursor-pointer items-center justify-center bg-popover py-1 inset-shadow-ui-surface [&_svg:not([class*='size-'])]:size-4",
        className
      )}
      {...props}
    >
      <CaretDownIcon />
    </SelectPrimitive.ScrollDownArrow>
  )
}

export {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectScrollDownButton,
  SelectScrollUpButton,
  SelectSeparator,
  SelectTrigger,
  SelectValue
}
