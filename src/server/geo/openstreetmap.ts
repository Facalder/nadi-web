import 'server-only'
import { z } from 'zod'
import { haversineKm, type Coordinates, type NearbySupplierDto } from '@/shared/supplier-discovery'

const GEOCODE_ENDPOINT = 'https://nominatim.openstreetmap.org/search'
const OVERPASS_ENDPOINT = 'https://overpass-api.de/api/interpreter'
const USER_AGENT = 'nadi-web/1.0'
const TIMEOUT_MS = 12_000
const RESULT_LIMIT = 25

const geocodeSchema = z.array(z.object({ lat: z.coerce.number(), lon: z.coerce.number() }))

const overpassSchema = z.object({
  elements: z.array(
    z.object({
      type: z.string(),
      id: z.number(),
      lat: z.number().optional(),
      lon: z.number().optional(),
      center: z.object({ lat: z.number(), lon: z.number() }).optional(),
      tags: z.record(z.string(), z.string()).optional()
    })
  )
})

async function requestJson(fetchImpl: typeof fetch, url: string, init: RequestInit = {}) {
  const response = await fetchImpl(url, {
    ...init,
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json', ...init.headers },
    signal: AbortSignal.timeout(TIMEOUT_MS)
  })
  if (!response.ok) throw new Error(`OpenStreetMap menjawab ${response.status}`)
  return response.json()
}

export async function geocodePlace(
  place: string,
  fetchImpl: typeof fetch = fetch
): Promise<Coordinates | null> {
  const params = new URLSearchParams({
    q: place,
    format: 'jsonv2',
    limit: '1',
    countrycodes: 'id'
  })
  const rows = geocodeSchema.parse(await requestJson(fetchImpl, `${GEOCODE_ENDPOINT}?${params}`))
  return rows[0] ? { latitude: rows[0].lat, longitude: rows[0].lon } : null
}

function buildOverpassQuery(origin: Coordinates, radiusKm: number): string {
  const around = `(around:${radiusKm * 1000},${origin.latitude},${origin.longitude})`
  return `[out:json][timeout:10];(nwr["shop"~"^(wholesale|trade)$"]${around};nwr["wholesale"]${around};nwr["shop"]["name"~"grosir|distributor|agen|supplier",i]${around};);out center tags 60;`
}

function formatAddress(tags: Record<string, string>): string | null {
  const street = [tags['addr:street'], tags['addr:housenumber']].filter(Boolean).join(' ')
  const area = [tags['addr:subdistrict'], tags['addr:city']].filter(Boolean).join(', ')
  return tags['addr:full'] ?? ([street, area].filter(Boolean).join(', ') || null)
}

export async function findNearbyWholesalers(
  origin: Coordinates,
  radiusKm: number,
  fetchImpl: typeof fetch = fetch
): Promise<NearbySupplierDto[]> {
  const payload = overpassSchema.parse(
    await requestJson(fetchImpl, OVERPASS_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ data: buildOverpassQuery(origin, radiusKm) }).toString()
    })
  )
  return payload.elements
    .flatMap((element) => {
      const tags = element.tags ?? {}
      const latitude = element.lat ?? element.center?.lat
      const longitude = element.lon ?? element.center?.lon
      if (!tags.name || latitude === undefined || longitude === undefined) return []
      return [
        {
          id: `${element.type}/${element.id}`,
          name: tags.name.slice(0, 120),
          address: formatAddress(tags)?.slice(0, 200) ?? null,
          phone: (tags.phone ?? tags['contact:phone'])?.slice(0, 30) ?? null,
          latitude,
          longitude,
          distanceKm: haversineKm(origin, { latitude, longitude }),
          sourceUrl: `https://www.openstreetmap.org/${element.type}/${element.id}`
        }
      ]
    })
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, RESULT_LIMIT)
}
