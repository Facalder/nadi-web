import { z } from 'zod'

export const latitudeSchema = z.number().min(-90).max(90)
export const longitudeSchema = z.number().min(-180).max(180)

export const supplierSearchSchema = z
  .object({
    latitude: latitudeSchema.optional(),
    longitude: longitudeSchema.optional(),
    place: z.string().trim().min(3).max(120).optional(),
    keyword: z.string().trim().max(60).optional(),
    radiusKm: z.number().int().min(1).max(25).default(5),
    saveAsStoreLocation: z.boolean().optional()
  })
  .strict()

export const supplierPriceSchema = z
  .object({
    supplierId: z.string().trim().min(1),
    productId: z.string().trim().min(1),
    unitPriceIdr: z.number().int().min(1).max(1_000_000_000)
  })
  .strict()

export const supplierPlaceFormSchema = z.object({
  place: z.string().trim().min(3, 'Tulis minimal 3 huruf nama kota atau daerah.').max(120)
})

export const supplierPriceFormSchema = z.object({
  supplierId: z.string().min(1, 'Pilih pemasok.'),
  unitPriceIdr: z
    .number()
    .nullable()
    .refine((value) => value !== null && value > 0, 'Isi harga beli per satuan.')
})

export type SupplierSearchInput = z.input<typeof supplierSearchSchema>
export type SupplierPriceInput = z.infer<typeof supplierPriceSchema>

export type Coordinates = { latitude: number; longitude: number }

export type NearbySupplierDto = Coordinates & {
  id: string
  name: string
  address: string | null
  phone: string | null
  distanceKm: number
  sourceUrl: string
}

export type SupplierSearchResultDto = {
  origin: Coordinates
  nearby: NearbySupplierDto[]
  web: Array<{ title: string; url: string; snippet: string }>
  notice: string | null
}

export type SupplierOfferDto = {
  supplierId: string
  supplierName: string
  phone: string | null
  distanceKm: number | null
  unitPriceIdr: number | null
  recordedAt: string | null
}

export function roundCoordinate(value: number): number {
  return Math.round(value * 1000) / 1000
}

export function haversineKm(from: Coordinates, to: Coordinates): number {
  const toRad = (degrees: number) => (degrees * Math.PI) / 180
  const dLat = toRad(to.latitude - from.latitude)
  const dLng = toRad(to.longitude - from.longitude)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(from.latitude)) * Math.cos(toRad(to.latitude)) * Math.sin(dLng / 2) ** 2
  return Math.round(12742 * Math.asin(Math.sqrt(a)) * 10) / 10
}
