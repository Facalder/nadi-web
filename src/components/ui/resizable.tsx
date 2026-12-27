'use client'

import { cn } from 'cn'
import * as ResizablePrimitive from 'react-resizable-panels'

function ResizablePanelGroup({ className, ...props }: ResizablePrimitive.GroupProps) {
  return (
    <ResizablePrimitive.Group
      data-slot="resizable-panel-group"
      className={cn('flex h-full w-full aria-[orientation=vertical]:flex-col', className)}
      {...props}
    />
  )
}

function ResizablePanel({ ...props }: ResizablePrimitive.PanelProps) {
  return <ResizablePrimitive.Panel data-slot="resizable-panel" {...props} />
}

function ResizableHandle({
  withHandle,
  className,
  ...props
}: ResizablePrimitive.SeparatorProps & {
  withHandle?: boolean
}) {
  return (
    <ResizablePrimitive.Separator
      data-slot="resizable-handle"
      className={cn(
        'group/resizable-handle relative flex w-px items-center justify-center bg-border transition-[background-color,box-shadow] duration-150 ease-[var(--ease-spring)] outline-none after:absolute after:inset-y-0 after:left-1/2 after:w-3 after:-translate-x-1/2 hover:bg-primary/50 focus-visible:bg-primary focus-visible:ring-[3px] focus-visible:ring-ring/40 active:bg-primary aria-[orientation=horizontal]:h-px aria-[orientation=horizontal]:w-full aria-[orientation=horizontal]:after:inset-x-0 aria-[orientation=horizontal]:after:inset-y-auto aria-[orientation=horizontal]:after:top-1/2 aria-[orientation=horizontal]:after:left-0 aria-[orientation=horizontal]:after:h-3 aria-[orientation=horizontal]:after:w-full aria-[orientation=horizontal]:after:translate-x-0 aria-[orientation=horizontal]:after:-translate-y-1/2 data-[separator=active]:bg-primary data-[separator=active]:ring-[3px] data-[separator=active]:ring-primary/20 data-[separator=hover]:bg-primary/50 [&[aria-orientation=horizontal]>div]:rotate-90',
        className
      )}
      {...props}
    >
      {withHandle && (
        <div
          aria-hidden="true"
          className="z-10 flex h-7 w-1 shrink-0 rounded-full bg-muted-foreground/35 inset-shadow-btn-surface transition-[background-color,box-shadow,width,height] duration-150 ease-[var(--ease-spring)] group-hover/resizable-handle:h-9 group-hover/resizable-handle:w-1.5 group-hover/resizable-handle:bg-primary/70 group-hover/resizable-handle:ring-2 group-hover/resizable-handle:ring-primary/15 group-focus-visible/resizable-handle:h-9 group-focus-visible/resizable-handle:w-1.5 group-focus-visible/resizable-handle:bg-primary group-data-[separator=active]/resizable-handle:h-11 group-data-[separator=active]/resizable-handle:w-1.5 group-data-[separator=active]/resizable-handle:bg-primary group-data-[separator=active]/resizable-handle:ring-4 group-data-[separator=active]/resizable-handle:ring-primary/20 group-data-[separator=hover]/resizable-handle:h-9 group-data-[separator=hover]/resizable-handle:w-1.5 group-data-[separator=hover]/resizable-handle:bg-primary/70 group-data-[separator=hover]/resizable-handle:ring-2 group-data-[separator=hover]/resizable-handle:ring-primary/15"
        />
      )}
    </ResizablePrimitive.Separator>
  )
}

export { ResizableHandle, ResizablePanel, ResizablePanelGroup }
