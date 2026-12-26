'use client'

import { useMemo, useState } from 'react'
import { MagnifyingGlassIcon, UserCircleIcon, UserPlusIcon, XIcon } from '@phosphor-icons/react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useDebouncedValue } from '@/hooks/use-table-state'
import { maskPhoneLast4 } from '@/shared/phone'
import { usePosCustomersQuery } from '../hooks/use-pos'
import type { PosCustomerItem } from '../types'
import { CustomerOptionList, QuickRegisterForm } from './pos-customer-picker-parts'

function detectDuplicateNames(items: readonly PosCustomerItem[]): boolean {
  const seen = new Set<string>()
  for (const item of items) {
    const key = item.fullName.trim().toLowerCase()
    if (seen.has(key)) return true
    seen.add(key)
  }
  return false
}

function PickerSearchPanel({
  query,
  setQuery,
  filtered,
  hasDuplicateNames,
  canManageCustomers,
  onSetGuestName,
  onSelectCustomer,
  onStartRegister
}: {
  query: string
  setQuery: (next: string) => void
  filtered: readonly PosCustomerItem[]
  hasDuplicateNames: boolean
  canManageCustomers: boolean
  onSetGuestName: (name: string) => void
  onSelectCustomer: (customer: PosCustomerItem) => void
  onStartRegister: () => void
}) {
  return (
    <div className="flex flex-col gap-2.5">
      <div className="relative">
        <MagnifyingGlassIcon
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          name="pos-customer-search"
          autoComplete="off"
          placeholder="Cari nama, 4 digit WA, atau PLG…"
          aria-label="Cari pelanggan"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="pl-8"
        />
      </div>
      {query.trim().length > 0 && (
        <Button
          type="button"
          variant="outline"
          onClick={() => onSetGuestName(query.trim())}
          className="justify-start text-left"
        >
          <span className="truncate">Pakai &ldquo;{query.trim()}&rdquo; sebagai Tamu</span>
        </Button>
      )}
      <CustomerOptionList
        matches={filtered}
        hasDuplicateNames={hasDuplicateNames}
        onSelect={onSelectCustomer}
      />
      {canManageCustomers && (
        <Button
          type="button"
          variant="ghost"
          onClick={onStartRegister}
          className="justify-start gap-2 text-primary"
        >
          <UserPlusIcon aria-hidden="true" />
          <span>Daftarkan Pelanggan Baru</span>
        </Button>
      )}
    </div>
  )
}

export function PosCustomerPicker(props: {
  canReadCustomers: boolean
  customerId: string | null
  customerName: string
  canManageCustomers: boolean
  createPending: boolean
  onSelectRegistered: (id: string, fullName: string) => void
  onSetGuestName: (name: string) => void
  onClear: () => void
  onCreateCustomer: (payload: { fullName: string; phone: string }) => Promise<PosCustomerItem>
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [registering, setRegistering] = useState(false)
  const [pickedCustomer, setPickedCustomer] = useState<PosCustomerItem | null>(null)
  const debouncedQuery = useDebouncedValue(query, 250)
  const customersQuery = usePosCustomersQuery(props.canReadCustomers, debouncedQuery)
  const matches = useMemo(
    () => (customersQuery.data?.items ?? []).slice(0, 20),
    [customersQuery.data?.items]
  )

  const selected = useMemo(() => {
    if (!props.customerId) return null
    if (pickedCustomer?.id === props.customerId) return pickedCustomer
    return matches.find((item) => item.id === props.customerId) ?? null
  }, [matches, pickedCustomer, props.customerId])

  const hasDuplicateNames = useMemo(() => detectDuplicateNames(matches), [matches])
  const maskedSelected = maskPhoneLast4(selected?.phone)
  const triggerLabel = selected
    ? `${selected.fullName}${maskedSelected ? ` (${maskedSelected})` : ''}`
    : props.customerId && props.customerName.trim()
      ? props.customerName.trim()
      : props.customerName.trim()
        ? `Tamu: ${props.customerName.trim()}`
        : 'Pemesan / Pelanggan…'

  return (
    <div className="flex items-center gap-1.5">
      <Popover
        open={open}
        onOpenChange={(next) => {
          setOpen(next)
          if (!next) setRegistering(false)
        }}
      >
        <PopoverTrigger
          render={
            <Button
              type="button"
              variant="outline"
              className="min-w-0 flex-1 justify-start gap-2 font-normal"
            />
          }
        >
          <UserCircleIcon weight="duotone" className="size-4 shrink-0" aria-hidden="true" />
          <span className="truncate text-sm">{triggerLabel}</span>
          {(selected || props.customerId) && (
            <Badge variant="secondary" className="ml-auto shrink-0 text-xs">
              Member
            </Badge>
          )}
        </PopoverTrigger>
        <PopoverContent align="start" className="w-[min(22rem,calc(100vw-2rem))] p-3">
          {registering ? (
            <QuickRegisterForm
              initialName={query.trim()}
              pending={props.createPending}
              onCancel={() => setRegistering(false)}
              onCreate={async (payload) => {
                const created = await props.onCreateCustomer(payload)
                setPickedCustomer(created)
                props.onSelectRegistered(created.id, created.fullName)
                setQuery('')
                setRegistering(false)
                setOpen(false)
              }}
            />
          ) : (
            <PickerSearchPanel
              query={query}
              setQuery={setQuery}
              filtered={matches}
              hasDuplicateNames={hasDuplicateNames}
              canManageCustomers={props.canManageCustomers}
              onSetGuestName={(name) => {
                setPickedCustomer(null)
                props.onSetGuestName(name)
                setQuery('')
                setOpen(false)
              }}
              onSelectCustomer={(customer) => {
                setPickedCustomer(customer)
                props.onSelectRegistered(customer.id, customer.fullName)
                setQuery('')
                setOpen(false)
              }}
              onStartRegister={() => setRegistering(true)}
            />
          )}
        </PopoverContent>
      </Popover>
      {(selected || props.customerId || props.customerName.trim()) && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Hapus pilihan pemesan"
          onClick={() => {
            setPickedCustomer(null)
            props.onClear()
          }}
        >
          <XIcon aria-hidden="true" />
        </Button>
      )}
    </div>
  )
}
