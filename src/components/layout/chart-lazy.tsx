'use client'

import dynamic from 'next/dynamic'
import { Skeleton } from '@/components/ui/skeleton'

const loading = () => <Skeleton className="size-full rounded-xl" />

export const ColumnPlot = dynamic(() => import('./chart-column'), { ssr: false, loading })
export const FlowPlot = dynamic(() => import('./chart-flow'), { ssr: false, loading })
export const LinesPlot = dynamic(() => import('./chart-lines'), { ssr: false, loading })
