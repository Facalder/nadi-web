'use client'

import * as React from 'react'
import { cn } from 'cn'
import { DayPicker, getDefaultClassNames, type DayButton, type Locale } from 'react-day-picker'

import { Button, buttonVariants } from '@/components/ui/button'
import { CaretLeftIcon, CaretRightIcon, CaretDownIcon } from '@phosphor-icons/react'

function buildCalendarClassNames(
  buttonVariant: React.ComponentProps<typeof Button>['variant'],
  captionLayout: React.ComponentProps<typeof DayPicker>['captionLayout'],
  showWeekNumber: boolean | undefined
) {
  const defaultClassNames = getDefaultClassNames()

  return {
    root: cn('w-fit', defaultClassNames.root),
    months: cn('relative flex flex-col gap-3 md:flex-row', defaultClassNames.months),
    month: cn('flex w-full flex-col gap-2.5', defaultClassNames.month),
    nav: cn(
      'absolute inset-x-0 top-0 flex w-full items-center justify-between gap-1',
      defaultClassNames.nav
    ),
    button_previous: cn(
      buttonVariants({ variant: buttonVariant }),
      'size-(--cell-size) rounded-(--cell-radius) border border-border bg-transparent p-0 text-foreground select-none hover:bg-accent aria-disabled:opacity-40',
      defaultClassNames.button_previous
    ),
    button_next: cn(
      buttonVariants({ variant: buttonVariant }),
      'size-(--cell-size) rounded-(--cell-radius) border border-border bg-transparent p-0 text-foreground select-none hover:bg-accent aria-disabled:opacity-40',
      defaultClassNames.button_next
    ),
    month_caption: cn(
      'flex h-(--cell-size) w-full items-center justify-center px-(--cell-size)',
      defaultClassNames.month_caption
    ),
    dropdowns: cn(
      'flex h-(--cell-size) w-full items-center justify-center gap-1.5 text-sm font-medium',
      defaultClassNames.dropdowns
    ),
    dropdown_root: cn(
      'relative inline-flex h-8 items-center rounded-(--cell-radius) border border-border bg-[var(--control-bg)] px-2 text-sm font-medium inset-shadow-btn-surface',
      defaultClassNames.dropdown_root
    ),
    dropdown: cn(
      'absolute inset-0 cursor-pointer bg-popover opacity-0',
      defaultClassNames.dropdown
    ),
    caption_label: cn(
      'font-heading font-semibold select-none',
      captionLayout === 'label'
        ? 'text-sm'
        : 'flex items-center gap-1 text-sm [&>svg]:size-3.5 [&>svg]:text-muted-foreground',
      defaultClassNames.caption_label
    ),
    month_grid: cn('w-full border-collapse', defaultClassNames.month_grid),
    weekdays: cn('flex', defaultClassNames.weekdays),
    weekday: cn(
      'flex-1 text-center text-xs font-medium text-muted-foreground select-none',
      defaultClassNames.weekday
    ),
    week: cn('mt-1 flex w-full', defaultClassNames.week),
    week_number_header: cn('w-(--cell-size) select-none', defaultClassNames.week_number_header),
    week_number: cn(
      'text-xs text-muted-foreground tabular-nums select-none',
      defaultClassNames.week_number
    ),
    day: cn(
      'group/day relative aspect-square h-full w-full p-0 text-center select-none',
      showWeekNumber
        ? '[&:nth-child(2)[data-selected=true]_button]:rounded-l-(--cell-radius)'
        : '[&:first-child[data-selected=true]_button]:rounded-l-(--cell-radius)',
      '[&:last-child[data-selected=true]_button]:rounded-r-(--cell-radius)',
      defaultClassNames.day
    ),
    range_start: cn(
      'relative isolate z-0 rounded-l-(--cell-radius) bg-primary/[0.1] dark:bg-primary/20',
      defaultClassNames.range_start
    ),
    range_middle: cn(
      'rounded-none bg-primary/[0.1] dark:bg-primary/20',
      defaultClassNames.range_middle
    ),
    range_end: cn(
      'relative isolate z-0 rounded-r-(--cell-radius) bg-primary/[0.1] dark:bg-primary/20',
      defaultClassNames.range_end
    ),
    today: cn('relative', defaultClassNames.today),
    outside: cn(
      'text-muted-foreground/60 aria-selected:text-muted-foreground',
      defaultClassNames.outside
    ),
    disabled: cn('text-muted-foreground opacity-40', defaultClassNames.disabled),
    hidden: cn('invisible', defaultClassNames.hidden)
  }
}

function CalendarRoot({
  className,
  rootRef,
  ...props
}: React.ComponentProps<'div'> & { rootRef?: React.Ref<HTMLDivElement> }) {
  return <div data-slot="calendar" ref={rootRef} className={cn(className)} {...props} />
}

function CalendarChevron({
  className,
  orientation,
  ...props
}: React.ComponentProps<typeof CaretLeftIcon> & {
  orientation?: 'left' | 'right' | 'up' | 'down'
}) {
  if (orientation === 'left') {
    return <CaretLeftIcon className={cn('size-3.5', className)} {...props} />
  }
  if (orientation === 'right') {
    return <CaretRightIcon className={cn('size-3.5', className)} {...props} />
  }
  return <CaretDownIcon className={cn('size-3.5', className)} {...props} />
}

function CalendarWeekNumber({ children, ...props }: React.ComponentProps<'td'>) {
  return (
    <td {...props}>
      <div className="flex size-(--cell-size) items-center justify-center text-center">
        {children}
      </div>
    </td>
  )
}

function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  captionLayout = 'label',
  buttonVariant = 'ghost',
  locale,
  formatters,
  components,
  ...props
}: React.ComponentProps<typeof DayPicker> & {
  buttonVariant?: React.ComponentProps<typeof Button>['variant']
}) {
  const defaultClasses = buildCalendarClassNames(buttonVariant, captionLayout, props.showWeekNumber)

  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      className={cn(
        'group/calendar rounded-2xl border border-border bg-popover p-3 inset-shadow-ui-surface shadow-[var(--shadow-float)] [--cell-radius:var(--radius-md)] [--cell-size:--spacing(9)] in-data-[slot=card-content]:rounded-none in-data-[slot=card-content]:border-0 in-data-[slot=card-content]:bg-transparent in-data-[slot=card-content]:p-0 in-data-[slot=card-content]:inset-shadow-none in-data-[slot=card-content]:shadow-none in-data-[slot=popover-content]:rounded-none in-data-[slot=popover-content]:border-0 in-data-[slot=popover-content]:bg-transparent in-data-[slot=popover-content]:p-0 in-data-[slot=popover-content]:inset-shadow-none in-data-[slot=popover-content]:shadow-none dark:shadow-none',
        String.raw`rtl:**:[.rdp-button\_next>svg]:rotate-180`,
        String.raw`rtl:**:[.rdp-button\_previous>svg]:rotate-180`,
        className
      )}
      captionLayout={captionLayout}
      locale={locale}
      formatters={{
        formatMonthDropdown: (date) => date.toLocaleString(locale?.code, { month: 'short' }),
        ...formatters
      }}
      classNames={{
        ...defaultClasses,
        ...classNames
      }}
      components={{
        Root: CalendarRoot,
        Chevron: CalendarChevron,
        DayButton: (dayButtonProps) => <CalendarDayButton locale={locale} {...dayButtonProps} />,
        WeekNumber: CalendarWeekNumber,
        ...components
      }}
      {...props}
    />
  )
}

function CalendarDayButton({
  className,
  day,
  modifiers,
  locale,
  ...props
}: React.ComponentProps<typeof DayButton> & { locale?: Partial<Locale> }) {
  const defaultClassNames = getDefaultClassNames()

  const ref = React.useRef<HTMLButtonElement>(null)
  React.useEffect(() => {
    if (modifiers.focused) ref.current?.focus()
  }, [modifiers.focused])

  return (
    <Button
      variant="ghost"
      size="icon"
      data-day={day.date.toLocaleDateString(locale?.code)}
      data-selected-single={
        modifiers.selected &&
        !modifiers.range_start &&
        !modifiers.range_end &&
        !modifiers.range_middle
      }
      data-range-start={modifiers.range_start}
      data-range-end={modifiers.range_end}
      data-range-middle={modifiers.range_middle}
      data-today={modifiers.today || undefined}
      className={cn(
        'relative isolate z-10 flex aspect-square size-(--cell-size) w-full min-w-(--cell-size) flex-col gap-0.5 rounded-(--cell-radius) border-0 leading-none font-normal tabular-nums transition-[color,background-color,box-shadow,transform] duration-150 ease-[var(--ease-spring)] group-data-[focused=true]/day:relative group-data-[focused=true]/day:z-10 group-data-[focused=true]/day:ring-[3px] group-data-[focused=true]/day:ring-ring/50 hover:bg-black/[0.04] hover:text-foreground active:scale-[0.94] dark:hover:bg-white/[0.08] data-[range-end=true]:rounded-(--cell-radius) data-[range-end=true]:bg-primary data-[range-end=true]:text-primary-foreground data-[range-end=true]:inset-shadow-btn-default data-[range-end=true]:hover:bg-primary/90 data-[range-end=true]:hover:text-primary-foreground data-[range-middle=true]:rounded-none data-[range-middle=true]:bg-transparent data-[range-middle=true]:text-foreground data-[range-middle=true]:hover:bg-primary/[0.18] data-[range-start=true]:rounded-(--cell-radius) data-[range-start=true]:bg-primary data-[range-start=true]:text-primary-foreground data-[range-start=true]:inset-shadow-btn-default data-[range-start=true]:hover:bg-primary/90 data-[range-start=true]:hover:text-primary-foreground data-[selected-single=true]:bg-primary data-[selected-single=true]:text-primary-foreground data-[selected-single=true]:inset-shadow-btn-default data-[selected-single=true]:hover:bg-primary/90 data-[selected-single=true]:hover:text-primary-foreground data-[today=true]:font-semibold data-[today=true]:text-primary dark:data-[today=true]:text-[#7daeff] data-[today=true]:after:pointer-events-none data-[today=true]:after:absolute data-[today=true]:after:bottom-1 data-[today=true]:after:left-1/2 data-[today=true]:after:size-1 data-[today=true]:after:-translate-x-1/2 data-[today=true]:after:rounded-full data-[today=true]:after:bg-primary dark:data-[today=true]:after:bg-[#7daeff] data-[range-end=true]:data-[today=true]:text-primary-foreground data-[range-end=true]:data-[today=true]:after:bg-primary-foreground data-[range-start=true]:data-[today=true]:text-primary-foreground data-[range-start=true]:data-[today=true]:after:bg-primary-foreground data-[selected-single=true]:data-[today=true]:text-primary-foreground data-[selected-single=true]:data-[today=true]:after:bg-primary-foreground [&>span]:text-xs [&>span]:opacity-70',
        defaultClassNames.day,
        className
      )}
      {...props}
    />
  )
}

export { Calendar, CalendarDayButton }
