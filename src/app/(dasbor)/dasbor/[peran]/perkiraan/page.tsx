import type { Metadata } from 'next'
import { ForecastsView } from '@/features/planning/components/forecasts-view'

export const metadata: Metadata = { title: 'Perkiraan Ramai | Nadi Web' }

export default function PlanningPage() {
  return <ForecastsView />
}
