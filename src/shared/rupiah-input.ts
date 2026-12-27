import { formatNumberId } from './format'

const MAX_DIGITS = 12

export function parseRupiahText(text: string): number | null {
  const commaIdx = text.indexOf(',')
  const wholePart = commaIdx === -1 ? text : text.slice(0, commaIdx)
  const digits = wholePart.replace(/\D/g, '').slice(0, MAX_DIGITS)
  return digits === '' ? null : Number(digits)
}

export function formatRupiahDigits(value: number | null): string {
  return value === null ? '' : formatNumberId(value)
}

export function caretAfterFormat(raw: string, caret: number, formatted: string): number {
  const digitsBeforeCaret = raw.slice(0, caret).replace(/\D/g, '').length
  let position = 0
  let seen = 0
  while (position < formatted.length && seen < digitsBeforeCaret) {
    if (/\d/.test(formatted[position] ?? '')) seen += 1
    position += 1
  }
  return position
}
