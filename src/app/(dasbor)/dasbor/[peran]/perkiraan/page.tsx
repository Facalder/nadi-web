import type { Metadata } from 'next'
import { ForecastsView } from '@/features/planning/components/forecasts-view'

export const metadata: Metadata = { title: 'Perkiraan Ramai' }

export default function PlanningPage() {
  return <ForecastsView />
}
