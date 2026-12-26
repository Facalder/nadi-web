import type { Metadata } from 'next'
import { CalendarView } from '@/features/planning/components/calendar-view'

export const metadata: Metadata = { title: 'Kalender Toko | Nadi Web' }

export default function CalendarPage() {
  return <CalendarView />
}
