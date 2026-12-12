/*
 * Home delivery is only offered in the province of Cienfuegos, Cuba, priced per
 * municipality. Prices are set by the admin (Admin → Delivery) and stored in
 * Firestore at `settings/delivery` as { municipalities: { [id]: { enabled, priceCents } } }.
 * No zod here: this module is used on the storefront.
 */

export const DELIVERY_PROVINCE = 'Cienfuegos'
export const DELIVERY_COUNTRY = 'Cuba'
export const DELIVERY_SETTINGS_DOC = { collection: 'settings', id: 'delivery' } as const
/** Highest delivery price an admin can set: $1,000.00. */
export const MAX_DELIVERY_PRICE_CENTS = 100000

export const MUNICIPALITIES = [
  { id: 'cienfuegos', name: 'Cienfuegos' },
  { id: 'abreus', name: 'Abreus' },
  { id: 'aguada', name: 'Aguada de Pasajeros' },
  { id: 'cruces', name: 'Cruces' },
  { id: 'cumanayagua', name: 'Cumanayagua' },
  { id: 'lajas', name: 'Lajas' },
  { id: 'palmira', name: 'Palmira' },
  { id: 'rodas', name: 'Rodas' },
] as const

export type MunicipalityId = (typeof MUNICIPALITIES)[number]['id']
export const MUNICIPALITY_IDS = MUNICIPALITIES.map(m => m.id) as MunicipalityId[]

export interface MunicipalityDelivery {
  enabled: boolean
  /** Null when the admin has not set a price; 0 means free delivery. */
  priceCents: number | null
}

export type DeliverySettings = Record<MunicipalityId, MunicipalityDelivery>

export function isMunicipalityId(value: unknown): value is MunicipalityId {
  return typeof value === 'string' && (MUNICIPALITY_IDS as string[]).includes(value)
}

export function municipalityName(id: unknown): string | null {
  return MUNICIPALITIES.find(m => m.id === id)?.name ?? null
}

function validPrice(value: unknown): number | null {
  return Number.isSafeInteger(value) && (value as number) >= 0 && (value as number) <= MAX_DELIVERY_PRICE_CENTS
    ? (value as number)
    : null
}

/** Reads the stored document; anything missing or malformed counts as "not delivered". */
export function parseDeliverySettings(raw: unknown): DeliverySettings {
  const stored = (raw as { municipalities?: unknown } | null | undefined)?.municipalities
  const entries = stored && typeof stored === 'object' ? (stored as Record<string, unknown>) : {}
  return Object.fromEntries(MUNICIPALITY_IDS.map(id => {
    const entry = entries[id] as { enabled?: unknown; priceCents?: unknown } | undefined
    return [id, { enabled: entry?.enabled === true, priceCents: validPrice(entry?.priceCents) }]
  })) as DeliverySettings
}

/** Delivery price for a municipality, or null when orders there can't be delivered. */
export function deliveryFeeCents(settings: DeliverySettings, municipality: unknown): number | null {
  if (!isMunicipalityId(municipality)) return null
  const { enabled, priceCents } = settings[municipality]
  return enabled && priceCents !== null ? priceCents : null
}
