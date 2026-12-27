import { normalizePhoneNumber } from './phone'

export function buildWhatsAppUrl(phone: string | null | undefined, message: string): string | null {
  const local = normalizePhoneNumber(phone)
  if (!local) return null
  const international = local.startsWith('0')
    ? `62${local.slice(1)}`
    : local.startsWith('8')
      ? `62${local}`
      : local
  if (international.length < 9) return null
  return `https://wa.me/${international}?text=${encodeURIComponent(message)}`
}

export function buildFollowUpTemplate(storeName: string, promoName: string | null): string {
  return promoName
    ? `Halo Kak {nama}, minggu ini ada ${promoName} di ${storeName}. Ditunggu ya!`
    : `Halo Kak {nama}, sudah lama tidak mampir ke ${storeName}. Ditunggu ya!`
}

export function fillCustomerName(template: string, fullName: string): string {
  return template.replaceAll('{nama}', fullName.trim().split(/\s+/)[0] ?? '')
}

export function buildSupplierOrderMessage(order: {
  supplierName: string
  poNumber: string
  lines: readonly string[]
}): string {
  return [
    `Halo ${order.supplierName}, saya mau pesan (${order.poNumber}):`,
    ...order.lines.map((line) => `- ${line}`),
    'Terima kasih.'
  ].join('\n')
}
