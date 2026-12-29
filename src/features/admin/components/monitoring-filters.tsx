'use client'

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { INCIDENT_SCOPE_LABELS, INCIDENT_SEVERITY_LABELS } from '@/shared/monitoring-labels'
import {
  INCIDENT_SCOPES,
  INCIDENT_SEVERITIES,
  INCIDENT_VIEW_FILTERS
} from '@/shared/monitoring-schemas'
import type { IncidentScope, IncidentSeverity, IncidentViewFilter } from '../types'

export type ScopeFilter = 'all' | IncidentScope
export type SeverityFilter = 'all' | IncidentSeverity

export const SCOPE_FILTERS: readonly ScopeFilter[] = ['all', ...INCIDENT_SCOPES]
export const SEVERITY_FILTERS: readonly SeverityFilter[] = ['all', ...INCIDENT_SEVERITIES]

const VIEW_TABS: Record<IncidentViewFilter, string> = {
  active: 'Aktif',
  open: 'Belum ditangani',
  acknowledged: 'Ditangani',
  resolved: 'Pulih'
}

const scopeLabel = (value: ScopeFilter) =>
  value === 'all' ? 'Semua sumber' : INCIDENT_SCOPE_LABELS[value]
const severityLabel = (value: SeverityFilter) =>
  value === 'all' ? 'Semua tingkat' : INCIDENT_SEVERITY_LABELS[value]

function FilterSelect<T extends string>({
  name,
  label,
  value,
  options,
  labelOf,
  onChange
}: {
  name: string
  label: string
  value: T
  options: readonly T[]
  labelOf: (value: T) => string
  onChange: (next: T) => void
}) {
  return (
    <Select
      name={name}
      value={value}
      onValueChange={(next) => {
        if (next) onChange(next as T)
      }}
    >
      <SelectTrigger aria-label={label} className="w-44 max-sm:flex-1">
        <SelectValue>{labelOf(value)}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          {options.map((option) => (
            <SelectItem key={option} value={option}>
              {labelOf(option)}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}

export function MonitoringFilters({
  view,
  scope,
  severity,
  onView,
  onScope,
  onSeverity
}: {
  view: IncidentViewFilter
  scope: ScopeFilter
  severity: SeverityFilter
  onView: (next: IncidentViewFilter) => void
  onScope: (next: ScopeFilter) => void
  onSeverity: (next: SeverityFilter) => void
}) {
  return (
    <div
      role="group"
      aria-label="Filter masalah"
      className="flex flex-wrap items-center justify-between gap-3"
    >
      <ToggleGroup
        variant="outline"
        spacing={0}
        aria-label="Status masalah"
        className="max-sm:w-full"
        value={[view]}
        onValueChange={(values) => {
          const next = values[0] as IncidentViewFilter | undefined
          if (next) onView(next)
        }}
      >
        {INCIDENT_VIEW_FILTERS.map((option) => (
          <ToggleGroupItem key={option} value={option} className="max-sm:flex-auto max-sm:px-2">
            {VIEW_TABS[option]}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
        <FilterSelect
          name="incident-scope"
          label="Sumber masalah"
          value={scope}
          options={SCOPE_FILTERS}
          labelOf={scopeLabel}
          onChange={onScope}
        />
        <FilterSelect
          name="incident-severity"
          label="Tingkat masalah"
          value={severity}
          options={SEVERITY_FILTERS}
          labelOf={severityLabel}
          onChange={onSeverity}
        />
      </div>
    </div>
  )
}
