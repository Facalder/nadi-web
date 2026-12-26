import 'server-only'
import { BadRequestError, ForbiddenError, NotFoundError } from '@/server/api/errors'
import { requireActiveWorkspace, requireDb } from '@/server/api/module-helpers'
import { getCacheStore } from '@/server/cache'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import { findNearbyWholesalers, geocodePlace } from '@/server/geo/openstreetmap'
import type { LlmWebSearchResult } from '@/server/llm/types'
import { searchWebGrounding } from '@/server/llm/web-search'
import { getLogger } from '@/server/logging/logger'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import { formatIdr } from '@/shared/format'
import { hasPermission } from '@/shared/permissions'
import { DASHBOARD_SUBPATHS } from '@/shared/routes'
import {
  haversineKm,
  roundCoordinate,
  type Coordinates,
  type NearbySupplierDto,
  type SupplierOfferDto,
  type SupplierPriceInput,
  type SupplierSearchInput,
  type SupplierSearchResultDto
} from '@/shared/supplier-discovery'
import {
  findStoreLocation,
  hasSupplierAndProduct,
  insertSupplierPrice,
  listOfferSuppliers,
  listSupplierPriceHistory,
  saveStoreLocation
} from './catalog-discovery-queries'

const CACHE_TTL_SECONDS = 86_400
const LEAD_RADIUS_KM = 10
const LEAD_INTENT = /distributor|pemasok|supplier|grosir|terdekat|termurah/i
const NEAREST_INTENT = /terdekat|sekitar|dekat/i

export type DiscoveryDeps = {
  fetchImpl?: typeof fetch
  searchWeb?: typeof searchWebGrounding
}

async function cached<T>(bindings: RuntimeBindings, key: string, load: () => Promise<T>) {
  const store = getCacheStore(bindings.CACHE_KV, bindings)
  try {
    const hit = await store.get<T>(key)
    if (hit) return hit
  } catch (error) {
    getLogger().warn({ err: error }, 'Cache pencarian pemasok tidak terbaca')
  }
  const value = await load()
  try {
    await store.set(key, value, CACHE_TTL_SECONDS)
  } catch (error) {
    getLogger().warn({ err: error }, 'Cache pencarian pemasok tidak tersimpan')
  }
  return value
}

async function loadNearby(
  origin: Coordinates,
  radiusKm: number,
  bindings: RuntimeBindings,
  deps: DiscoveryDeps
): Promise<{ nearby: NearbySupplierDto[]; notice: string | null }> {
  try {
    const nearby = await cached(
      bindings,
      `osm:nearby:${origin.latitude}:${origin.longitude}:${radiusKm}`,
      () => findNearbyWholesalers(origin, radiusKm, deps.fetchImpl)
    )
    return {
      nearby,
      notice: nearby.length
        ? null
        : 'Belum ada grosir tercatat di OpenStreetMap pada jarak ini. Coba perbesar jaraknya.'
    }
  } catch (error) {
    getLogger().warn({ err: error }, 'Pencarian OpenStreetMap gagal')
    return { nearby: [], notice: 'OpenStreetMap sedang tidak bisa dihubungi. Coba lagi nanti.' }
  }
}

async function resolveOrigin(
  input: SupplierSearchInput,
  workspaceId: string,
  bindings: RuntimeBindings,
  deps: DiscoveryDeps
): Promise<Coordinates | null> {
  if (input.latitude !== undefined && input.longitude !== undefined) {
    return { latitude: input.latitude, longitude: input.longitude }
  }
  if (!input.place) return findStoreLocation(requireDb(bindings), workspaceId)
  const place = input.place.toLowerCase()
  try {
    const found = await cached(bindings, `osm:geocode:${place}`, async () => ({
      point: await geocodePlace(place, deps.fetchImpl)
    }))
    return found.point
  } catch (error) {
    getLogger().warn({ err: error }, 'Pencarian nama tempat gagal')
    return null
  }
}

export async function searchNearbySuppliers(
  actor: AuthActor,
  input: SupplierSearchInput,
  bindings: RuntimeBindings,
  deps: DiscoveryDeps = {}
): Promise<SupplierSearchResultDto> {
  const workspace = requireActiveWorkspace(actor)
  const found = await resolveOrigin(input, workspace.workspaceId, bindings, deps)
  if (!found) {
    throw new BadRequestError('Lokasi belum ditemukan. Izinkan lokasi atau tulis nama kotanya.')
  }
  const origin = {
    latitude: roundCoordinate(found.latitude),
    longitude: roundCoordinate(found.longitude)
  }
  if (input.saveAsStoreLocation) {
    if (!hasPermission(workspace.effectivePermissions, 'suppliers:manage')) {
      throw new ForbiddenError('Jabatanmu belum bisa menyimpan lokasi toko')
    }
    await saveStoreLocation(requireDb(bindings), workspace.workspaceId, origin, new Date())
  }
  const searchWeb = deps.searchWeb ?? searchWebGrounding
  const [{ nearby, notice }, web] = await Promise.all([
    loadNearby(origin, input.radiusKm ?? 5, bindings, deps),
    input.place
      ? searchWeb(
          `distributor grosir ${input.keyword ?? ''} ${input.place}`,
          bindings as unknown as Record<string, unknown>
        )
      : []
  ])
  return { origin, nearby, web, notice }
}

function compareOffers(a: SupplierOfferDto, b: SupplierOfferDto) {
  const price = (a.unitPriceIdr ?? Infinity) - (b.unitPriceIdr ?? Infinity)
  if (price) return price
  return (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity) || 0
}

export async function compareSupplierOffers(
  actor: AuthActor,
  productId: string,
  bindings: RuntimeBindings
): Promise<SupplierOfferDto[]> {
  const { workspaceId } = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const [store, rows, history] = await Promise.all([
    findStoreLocation(db, workspaceId),
    listOfferSuppliers(db, workspaceId),
    listSupplierPriceHistory(db, workspaceId, productId)
  ])
  const latest = new Map<string, (typeof history)[number]>()
  for (const entry of history) {
    const current = latest.get(entry.supplierId)
    if (!current || entry.recordedAt > current.recordedAt) latest.set(entry.supplierId, entry)
  }
  return rows
    .map((row) => {
      const price = latest.get(row.id)
      return {
        supplierId: row.id,
        supplierName: row.name,
        phone: row.phone,
        distanceKm:
          store && row.latitude !== null && row.longitude !== null
            ? haversineKm(store, { latitude: row.latitude, longitude: row.longitude })
            : null,
        unitPriceIdr: price?.unitPriceIdr ?? null,
        recordedAt: price?.recordedAt.toISOString() ?? null
      }
    })
    .sort(compareOffers)
}

export async function addSupplierPrice(
  actor: AuthActor,
  input: SupplierPriceInput,
  bindings: RuntimeBindings
): Promise<{ saved: true }> {
  const { workspaceId } = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  if (!(await hasSupplierAndProduct(db, workspaceId, input.supplierId, input.productId))) {
    throw new NotFoundError('Pemasok atau bahan tidak ditemukan')
  }
  await insertSupplierPrice(db, { ...input, workspaceId, now: new Date() })
  return { saved: true }
}

export async function findSupplierLeads(
  actor: AuthActor,
  message: string,
  products: ReadonlyArray<{ id: string; name: string }>,
  bindings: RuntimeBindings,
  deps: DiscoveryDeps = {}
): Promise<{ sources: LlmWebSearchResult[]; note: string | null }> {
  const workspace = requireActiveWorkspace(actor)
  if (
    !LEAD_INTENT.test(message) ||
    !hasPermission(workspace.effectivePermissions, 'suppliers:read')
  ) {
    return { sources: [], note: null }
  }
  const lower = message.toLowerCase()
  const named = products.filter((item) => lower.includes(item.name.toLowerCase())).slice(0, 2)
  const offers = await Promise.all(
    named.map(async (product) => {
      const rows = await compareSupplierOffers(actor, product.id, bindings)
      return rows
        .filter((row) => row.unitPriceIdr !== null)
        .slice(0, 3)
        .map((row) => ({
          title: row.supplierName,
          url: DASHBOARD_SUBPATHS.SUPPLIERS,
          snippet: `Pemasok terdaftar. Harga terakhir ${product.name}: ${formatIdr(row.unitPriceIdr!)}.${row.distanceKm === null ? '' : ` Jarak ${row.distanceKm} km.`}`
        }))
    })
  )
  const store = await findStoreLocation(requireDb(bindings), workspace.workspaceId)
  if (!store) {
    return {
      sources: offers.flat(),
      note: NEAREST_INTENT.test(message)
        ? 'Lokasi toko belum ada. Buka halaman Pemasok lalu tekan "Gunakan lokasi saya" supaya saya bisa mencari yang terdekat.'
        : null
    }
  }
  const { nearby } = await loadNearby(store, LEAD_RADIUS_KM, bindings, deps)
  const places = nearby.slice(0, 5).map((item) => ({
    title: item.name,
    url: item.sourceUrl,
    snippet: [
      `Grosir ${item.distanceKm} km dari toko.`,
      item.address,
      item.phone ? `Telepon ${item.phone}` : null
    ]
      .filter(Boolean)
      .join(' ')
  }))
  return { sources: [...offers.flat(), ...places], note: null }
}
