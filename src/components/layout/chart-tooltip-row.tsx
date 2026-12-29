export function ChartTooltipRow({
  label,
  value,
  color
}: {
  label: string
  value: string
  color?: string
}) {
  return (
    <span className="flex w-full items-center justify-between gap-4 whitespace-nowrap">
      <span className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
        {color ? (
          <span
            aria-hidden="true"
            className="size-2 shrink-0 rounded-[2px]"
            style={{ background: color }}
          />
        ) : null}
        <span className="truncate">{label}</span>
      </span>
      <span className="shrink-0 font-medium text-foreground tabular-nums">{value}</span>
    </span>
  )
}
