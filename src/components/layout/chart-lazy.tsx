'use client'

import dynamic from 'next/dynamic'
import { Skeleton } from '@/components/ui/skeleton'

const loading = () => <Skeleton className="size-full rounded-xl" />

export const AreaPlot = dynamic(() => import('./chart-area'), { ssr: false, loading })
export const ColumnPlot = dynamic(() => import('./chart-column'), { ssr: false, loading })
export const FlowPlot = dynamic(() => import('./chart-flow'), { ssr: false, loading })
export const LinesPlot = dynamic(() => import('./chart-lines'), { ssr: false, loading })
export const PiePlot = dynamic(() => import('./chart-pie'), { ssr: false, loading })
