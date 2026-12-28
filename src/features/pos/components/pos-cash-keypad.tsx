'use client'

import { BackspaceIcon } from '@phosphor-icons/react'
import { useState } from 'react'
import { RupiahInput } from '@/components/layout/rupiah-input'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { formatIdr } from '@/shared/format'

const KEYPAD_KEYS = ['7', '8', '9', '4', '5', '6', '1', '2', '3', '0', '00', '000'] as const
const MAX_CASH_IDR = 1000000000

export function CashKeypad({
  amountPaidIdr,
  totalIdr,
  onChange
}: {
  amountPaidIdr: number
  totalIdr: number
  onChange: (next: number) => void
}) {
  const presets = Array.from(
    new Set([
      totalIdr,
      Math.ceil(totalIdr / 10000) * 10000,
      Math.ceil(totalIdr / 20000) * 20000,
      Math.ceil(totalIdr / 50000) * 50000,
      100000
    ])
  )
    .filter((v) => v >= totalIdr && v > 0)
    .slice(0, 4)

  const [replaceOnKey, setReplaceOnKey] = useState(true)

  function pickAmount(amount: number) {
    setReplaceOnKey(true)
    onChange(amount)
  }

  function editAmount(amount: number) {
    setReplaceOnKey(false)
    onChange(Math.min(MAX_CASH_IDR, amount))
  }

  function appendKey(key: string) {
    editAmount(Number(`${replaceOnKey ? '' : amountPaidIdr}${key}`))
  }

  function handleBackspace() {
    const str = String(amountPaidIdr)
    editAmount(str.length <= 1 ? 0 : Number(str.slice(0, -1)))
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <RupiahInput
          name="pos-modal-amount-paid"
          aria-label="Nominal uang diterima dalam rupiah"
          placeholder="Uang diterima…"
          value={amountPaidIdr > 0 ? amountPaidIdr : null}
          onFocus={(e) => e.target.select()}
          onValueChange={(next) => editAmount(next ?? 0)}
          className="font-semibold"
        />
        <ButtonGroup className="shrink-0">
          <Button type="button" variant="outline" onClick={() => pickAmount(0)}>
            Nolkan
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Hapus satu angka"
            onClick={handleBackspace}
          >
            <BackspaceIcon weight="duotone" aria-hidden="true" />
          </Button>
        </ButtonGroup>
      </div>
      <ToggleGroup
        variant="outline"
        spacing={1.5}
        aria-label="Pilihan cepat nominal tunai"
        value={presets.includes(amountPaidIdr) ? [String(amountPaidIdr)] : []}
        onValueChange={(next) => {
          const picked = next[0]
          if (picked) pickAmount(Number(picked))
        }}
        className="grid w-full grid-cols-2 sm:grid-cols-4"
      >
        {presets.map((amount, index) => (
          <ToggleGroupItem
            key={amount}
            value={String(amount)}
            className="type-numeric w-full px-2 text-xs"
          >
            {index === 0 ? 'Uang Pas' : formatIdr(amount)}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <div className="grid grid-cols-3 gap-1.5">
        {KEYPAD_KEYS.map((key) => (
          <Button
            key={key}
            type="button"
            variant="outline"
            onClick={() => appendKey(key)}
            className="type-numeric font-medium"
          >
            {key}
          </Button>
        ))}
      </div>
    </div>
  )
}
