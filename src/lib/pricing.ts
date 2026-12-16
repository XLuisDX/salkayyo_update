export const currencies = ['USD', 'EUR'] as const
export type Currency = typeof currencies[number]
export type Pricing = {
  taxBps: Record<Currency, number>
  eurPerUsd: number | null
}

export const defaultPricing: Pricing = {
  taxBps: { USD: 1000, EUR: 900 },
  eurPerUsd: null,
}

export function pricingFor(currency: Currency, pricing: Pricing) {
  const rate = currency === 'EUR' ? pricing.eurPerUsd : 1
  if (!rate) return null
  const units = Math.round(rate * 1_000_000)
  const bps = pricing.taxBps[currency]
  // Convert unit prices before multiplying quantities so each line adds up.
  const convert = (cents: number) => Math.round(cents * units / 1_000_000)
  function totals(subtotal: number, deliveryUsd: number) {
    const delivery = convert(deliveryUsd)
    const tax = Math.round(subtotal * bps / 10_000)
    return { subtotal, delivery, tax, total: subtotal + delivery + tax }
  }
  return { convert, totals, taxRate: bps / 100, exchangeRate: rate }
}
