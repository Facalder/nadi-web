'use client'

import * as React from 'react'
import { cn } from 'cn'
import * as RechartsPrimitive from 'recharts'
import type { TooltipValueType } from 'recharts'
import { useChart, type ChartConfig } from '@/components/ui/chart-context'

type TooltipNameType = number | string

type ChartTooltipProps = React.ComponentProps<typeof RechartsPrimitive.Tooltip> &
  React.ComponentProps<'div'> & {
    hideLabel?: boolean
    hideIndicator?: boolean
    indicator?: 'line' | 'dot' | 'dashed'
    nameKey?: string
    labelKey?: string
  } & Omit<
    RechartsPrimitive.DefaultTooltipContentProps<TooltipValueType, TooltipNameType>,
    'accessibilityLayer'
  >

type TooltipPayloadItem = NonNullable<ChartTooltipProps['payload']>[number]

function getPayloadConfigFromPayload(config: ChartConfig, payload: unknown, key: string) {
  if (typeof payload !== 'object' || payload === null) {
    return undefined
  }

  const payloadPayload =
    'payload' in payload && typeof payload.payload === 'object' && payload.payload !== null
      ? payload.payload
      : undefined

  let configLabelKey: string = key

  if (key in payload && typeof payload[key as keyof typeof payload] === 'string') {
    configLabelKey = payload[key as keyof typeof payload] as string
  } else if (
    payloadPayload &&
    key in payloadPayload &&
    typeof payloadPayload[key as keyof typeof payloadPayload] === 'string'
  ) {
    configLabelKey = payloadPayload[key as keyof typeof payloadPayload] as string
  }

  return configLabelKey in config ? config[configLabelKey] : config[key]
}

function ChartTooltipItemRow({
  item,
  index,
  config,
  indicator,
  hideIndicator,
  nestLabel,
  tooltipLabel,
  formatter,
  color,
  nameKey
}: {
  item: TooltipPayloadItem
  index: number
  config: ChartConfig
  indicator: 'line' | 'dot' | 'dashed'
  hideIndicator: boolean
  nestLabel: boolean
  tooltipLabel: React.ReactNode
  formatter?: ChartTooltipProps['formatter']
  color?: string
  nameKey?: string
}) {
  const key = `${nameKey ?? item.name ?? item.dataKey ?? 'value'}`
  const itemConfig = getPayloadConfigFromPayload(config, item, key)
  const indicatorColor = color ?? item.payload?.fill ?? item.color

  return (
    <div
      className={cn(
        'flex w-full flex-wrap items-stretch gap-2 [&>svg]:h-2.5 [&>svg]:w-2.5 [&>svg]:text-muted-foreground',
        indicator === 'dot' && 'items-center'
      )}
    >
      {formatter && item?.value !== undefined && item.name ? (
        formatter(item.value, item.name, item, index, item.payload)
      ) : (
        <>
          {itemConfig?.icon ? (
            <itemConfig.icon />
          ) : (
            !hideIndicator && (
              <div
                className={cn(
                  'shrink-0 rounded-[3px] border border-foreground/15 bg-(--color-bg)',
                  {
                    'h-2.5 w-2.5': indicator === 'dot',
                    'w-1 border-0': indicator === 'line',
                    'w-0 border-[1.5px] border-dashed border-(--color-border) bg-transparent':
                      indicator === 'dashed',
                    'my-0.5': nestLabel && indicator === 'dashed'
                  }
                )}
                style={
                  {
                    '--color-bg': indicatorColor,
                    '--color-border': indicatorColor
                  } as React.CSSProperties
                }
              />
            )
          )}
          <div
            className={cn(
              'flex flex-1 justify-between leading-none',
              nestLabel ? 'items-end' : 'items-center'
            )}
          >
            <div className="grid gap-1.5">
              {nestLabel ? tooltipLabel : null}
              <span className="text-muted-foreground">{itemConfig?.label ?? item.name}</span>
            </div>
            {item.value !== undefined && item.value !== null && (
              <span className="font-mono font-medium text-foreground tabular-nums">
                {typeof item.value === 'number' ? item.value.toLocaleString() : String(item.value)}
              </span>
            )}
          </div>
        </>
      )}
    </div>
  )
}

function ChartTooltipContent({
  active,
  payload,
  className,
  indicator = 'dot',
  hideLabel = false,
  hideIndicator = false,
  label,
  labelFormatter,
  labelClassName,
  formatter,
  color,
  nameKey,
  labelKey
}: ChartTooltipProps) {
  const { config } = useChart()

  const tooltipLabel = React.useMemo(() => {
    if (hideLabel || !payload?.length) {
      return null
    }

    const [item] = payload
    const key = `${labelKey ?? item?.dataKey ?? item?.name ?? 'value'}`
    const itemConfig = getPayloadConfigFromPayload(config, item, key)
    const value =
      !labelKey && typeof label === 'string' ? (config[label]?.label ?? label) : itemConfig?.label

    if (labelFormatter) {
      return (
        <div className={cn('font-medium', labelClassName)}>{labelFormatter(value, payload)}</div>
      )
    }

    if (!value) {
      return null
    }

    return <div className={cn('font-medium', labelClassName)}>{value}</div>
  }, [label, labelFormatter, payload, hideLabel, labelClassName, config, labelKey])

  if (!active || !payload?.length) {
    return null
  }

  const nestLabel = payload.length === 1 && indicator !== 'dot'

  return (
    <div
      className={cn(
        'grid min-w-32 items-start gap-1.5 rounded-xl border border-border bg-popover bg-clip-padding px-3 py-2 text-xs text-popover-foreground inset-shadow-ui-overlay shadow-[var(--shadow-float)] dark:shadow-[0_8px_28px_-6px_rgb(0_0_0/0.55)]',
        className
      )}
    >
      {!nestLabel ? tooltipLabel : null}
      <div className="grid gap-1.5">
        {payload
          .filter((item) => item.type !== 'none')
          .map((item, index) => (
            <ChartTooltipItemRow
              key={index}
              item={item}
              index={index}
              config={config}
              indicator={indicator}
              hideIndicator={hideIndicator}
              nestLabel={nestLabel}
              tooltipLabel={tooltipLabel}
              formatter={formatter}
              color={color}
              nameKey={nameKey}
            />
          ))}
      </div>
    </div>
  )
}

function ChartLegendContent({
  className,
  hideIcon = false,
  payload,
  verticalAlign = 'bottom',
  nameKey
}: React.ComponentProps<'div'> & {
  hideIcon?: boolean
  nameKey?: string
} & RechartsPrimitive.DefaultLegendContentProps) {
  const { config } = useChart()

  if (!payload?.length) {
    return null
  }

  return (
    <div
      className={cn(
        'flex items-center justify-center gap-4',
        verticalAlign === 'top' ? 'pb-3' : 'pt-3',
        className
      )}
    >
      {payload
        .filter((item) => item.type !== 'none')
        .map((item, index) => {
          const key = `${nameKey ?? item.dataKey ?? 'value'}`
          const itemConfig = getPayloadConfigFromPayload(config, item, key)

          return (
            <div
              key={index}
              className={cn(
                'flex items-center gap-1.5 [&>svg]:h-3 [&>svg]:w-3 [&>svg]:text-muted-foreground'
              )}
            >
              {itemConfig?.icon && !hideIcon ? (
                <itemConfig.icon />
              ) : (
                <div
                  className="h-2.5 w-2.5 shrink-0 rounded-[3px] border border-foreground/15"
                  style={{
                    backgroundColor: item.color
                  }}
                />
              )}
              {itemConfig?.label}
            </div>
          )
        })}
    </div>
  )
}

export { ChartTooltipContent, ChartLegendContent }
