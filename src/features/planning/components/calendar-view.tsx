'use client'

import { useState } from 'react'
import { CalendarDotsIcon, ListBulletsIcon } from '@phosphor-icons/react'
import { PageHeader, PageHeaderButton } from '@/components/layout/page-header'
import { ConfirmActionDialog } from '@/components/layout/state-views'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useAuthMeQuery } from '@/features/auth'
import { formatBusinessDateKey } from '@/shared/format'
import { hasPermission } from '@/shared/permissions'
import { usePlanningMutations } from '../hooks/use-planning'
import type { CalendarEventItem } from '../types'
import { CalendarFormSheet } from './calendar-form-sheet'
import { CalendarListView } from './calendar-list-view'
import { CalendarMonthView } from './calendar-month-view'

type CalendarViewMode = 'month' | 'list'

function CalendarViewToggle({
  value,
  onChange
}: {
  value: CalendarViewMode
  onChange: (value: CalendarViewMode) => void
}) {
  return (
    <ToggleGroup
      variant="outline"
      spacing={0}
      aria-label="Tampilan agenda"
      value={[value]}
      onValueChange={(next) => {
        const selected = next[0]
        if (selected === 'month' || selected === 'list') onChange(selected)
      }}
    >
      <ToggleGroupItem value="month">
        <CalendarDotsIcon aria-hidden="true" />
        Kalender
      </ToggleGroupItem>
      <ToggleGroupItem value="list">
        <ListBulletsIcon aria-hidden="true" />
        Daftar
      </ToggleGroupItem>
    </ToggleGroup>
  )
}

export function CalendarView() {
  const meQuery = useAuthMeQuery(true)
  const canManage = hasPermission(
    meQuery.data?.activeWorkspace?.effectivePermissions ?? [],
    'forecast:manage'
  )
  const [todayKey] = useState(() => formatBusinessDateKey(new Date()))
  const [view, setView] = useState<CalendarViewMode>('month')
  const [selectedKey, setSelectedKey] = useState(todayKey)
  const [monthKey, setMonthKey] = useState(() => todayKey.slice(0, 7))
  const [form, setForm] = useState({ open: false, dateKey: todayKey })
  const [deleting, setDeleting] = useState<CalendarEventItem | null>(null)
  const mutations = usePlanningMutations()
  const viewToggle = <CalendarViewToggle value={view} onChange={setView} />

  function selectDate(dateKey: string) {
    setSelectedKey(dateKey)
    setMonthKey(dateKey.slice(0, 7))
  }

  function changeMonth(nextMonthKey: string) {
    selectDate(todayKey.startsWith(nextMonthKey) ? todayKey : `${nextMonthKey}-01`)
  }

  function openForm(dateKey: string) {
    setForm({ open: true, dateKey })
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Kalender Toko"
        description="Tandai tanggal gajian, hari libur, atau acara sekitar."
        actions={
          canManage && (
            <>
              <PageHeaderButton onClick={() => openForm(view === 'month' ? selectedKey : todayKey)}>
                Tambah Agenda
              </PageHeaderButton>
              <PageHeaderButton
                variant="outline"
                disabled={mutations.seedCalendar.isPending}
                onClick={() => mutations.seedCalendar.mutate()}
              >
                {mutations.seedCalendar.isPending ? 'Mengisi…' : 'Isi Libur Indonesia'}
              </PageHeaderButton>
            </>
          )
        }
      />

      {view === 'month' ? (
        <CalendarMonthView
          monthKey={monthKey}
          selectedKey={selectedKey}
          todayKey={todayKey}
          canManage={canManage}
          viewToggle={viewToggle}
          onMonthChange={changeMonth}
          onSelectDate={selectDate}
          onAdd={openForm}
          onDelete={setDeleting}
        />
      ) : (
        <CalendarListView canManage={canManage} viewToggle={viewToggle} onDelete={setDeleting} />
      )}

      <CalendarFormSheet
        key={form.dateKey}
        initialDate={form.dateKey}
        open={form.open}
        onOpenChange={(open) => setForm((current) => ({ ...current, open }))}
        pending={mutations.saveEvent.isPending}
        onSave={async (payload) => {
          await mutations.saveEvent.mutateAsync({ payload })
          selectDate(payload.eventDate)
        }}
      />
      <ConfirmActionDialog
        open={Boolean(deleting)}
        onOpenChange={(n) => {
          if (!n) setDeleting(null)
        }}
        title="Pindahkan agenda ke Sampah?"
        description={
          deleting?.isRecurringMonthly
            ? `"${deleting.title}" akan hilang dari semua bulan. Agenda dapat dikembalikan selama 30 hari.`
            : 'Agenda dapat dikembalikan selama 30 hari.'
        }
        confirmLabel="Pindahkan ke Sampah"
        destructive
        pending={mutations.removeEvent.isPending}
        onConfirm={() => {
          if (!deleting) return
          mutations.removeEvent.mutate(deleting.id, { onSuccess: () => setDeleting(null) })
        }}
      />
    </div>
  )
}
