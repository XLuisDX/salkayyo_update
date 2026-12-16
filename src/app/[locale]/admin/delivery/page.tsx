'use client'

import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Loader2, Save, Truck } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { currencies } from '@/lib/pricing'
import { DeliveryService } from '@/services/delivery.service'
import {
  MAX_DELIVERY_PRICE_CENTS,
  MUNICIPALITIES,
  type DeliverySettings,
  type MunicipalityId,
} from '@/lib/delivery'

type Row = { enabled: boolean; price: string }
type Rows = Record<MunicipalityId, Row>

const toRows = (settings: DeliverySettings) => Object.fromEntries(MUNICIPALITIES.map(({ id }) => {
  const { enabled, priceCents } = settings[id]
  return [id, { enabled, price: priceCents === null ? '' : (priceCents / 100).toFixed(2) }]
})) as Rows

/** "5", "5.5", "5.50" → cents; null for blank or anything that isn't a 0–1000 amount with up to 2 decimals. */
function toCents(price: string): number | null {
  const trimmed = price.trim().replace(',', '.')
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return null
  const cents = Math.round(Number(trimmed) * 100)
  return cents <= MAX_DELIVERY_PRICE_CENTS ? cents : null
}

export default function AdminDeliveryPage() {
  const t = useTranslations('admin')
  const tCommon = useTranslations('common')
  const [rows, setRows] = useState<Rows | null>(null)
  const [rates, setRates] = useState({ USD: '', EUR: '', exchange: '' })
  const [saving, setSaving] = useState(false)
  const [showErrors, setShowErrors] = useState(false)

  useEffect(() => {
    DeliveryService.getSettings()
      .then(({ delivery, pricing }) => {
        setRows(toRows(delivery))
        setRates({
          USD: String(pricing.taxBps.USD / 100),
          EUR: String(pricing.taxBps.EUR / 100),
          exchange: pricing.eurPerUsd?.toString() ?? '',
        })
      })
      .catch(error => {
        console.error('Error loading delivery settings:', error)
        toast.error(t('deliveryLoadError'))
      })
  }, [t])

  const update = (id: MunicipalityId, change: Partial<Row>) =>
    setRows(current => (current ? { ...current, [id]: { ...current[id], ...change } } : current))

  // A row is invalid when it's enabled without a valid price, or has a price that isn't valid.
  const invalid = (row: Row) => (row.enabled || row.price.trim() !== '') && toCents(row.price) === null

  const handleSave = async () => {
    if (!rows) return
    const USD = toCents(rates.USD)
    const EUR = toCents(rates.EUR)
    const raw = rates.exchange.trim().replace(',', '.')
    const eurPerUsd = raw ? Number(raw) : null
    if (USD === null || EUR === null || USD > 10000 || EUR > 10000 ||
        (raw && (!/^\d+(\.\d{1,6})?$/.test(raw) || !eurPerUsd))) {
      toast.error(t('ratesInvalid'))
      return
    }
    if (MUNICIPALITIES.some(({ id }) => invalid(rows[id]))) {
      setShowErrors(true)
      toast.error(t('deliveryInvalid'))
      return
    }
    setSaving(true)
    try {
      const settings = Object.fromEntries(MUNICIPALITIES.map(({ id }) => [
        id, { enabled: rows[id].enabled, priceCents: rows[id].price.trim() === '' ? null : toCents(rows[id].price) },
      ])) as DeliverySettings
      await DeliveryService.save(settings, { taxBps: { USD, EUR }, eurPerUsd })
      setShowErrors(false)
      toast.success(t('deliverySaved'))
    } catch (error) {
      console.error('Error saving delivery settings:', error)
      toast.error(tCommon('error'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="flex items-center gap-3 text-3xl font-light tracking-tight">
          <Truck className="h-7 w-7 text-muted-foreground" />
          {t('deliveryTitle')}
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{t('deliverySubtitle')}</p>
      </div>

      {!rows ? (
        <Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" />
      ) : (
        <div className="space-y-4">
          <fieldset disabled={saving} className="rounded-2xl border bg-card p-5 space-y-3">
            <legend className="px-2 font-medium">{t('paymentRates')}</legend>
            <div className="grid gap-4 sm:grid-cols-3">
              {([...currencies, 'exchange'] as const).map(key => (
                <label key={key} className="space-y-2 text-sm font-medium">
                  <span>{key === 'exchange' ? '1 USD = EUR' : t('currencyTax', { currency: key })}</span>
                  <Input inputMode="decimal" value={rates[key]} onChange={event =>
                    setRates({ ...rates, [key]: event.target.value })} />
                </label>
              ))}
            </div>
            <p className="text-sm text-muted-foreground">{t('ratesHint')}</p>
          </fieldset>
          <div className="overflow-hidden rounded-2xl border bg-card">
            <div className="hidden grid-cols-[1fr_auto_10rem] gap-4 border-b bg-muted/50 px-5 py-3 text-xs font-medium uppercase tracking-wider text-muted-foreground sm:grid">
              <span>{t('municipality')}</span>
              <span>{t('deliveryEnabled')}</span>
              <span>{t('deliveryPrice')}</span>
            </div>
            <ul className="divide-y">
              {MUNICIPALITIES.map(({ id, name }) => {
                const row = rows[id]
                const error = showErrors && invalid(row)
                return (
                  <li key={id} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 px-5 py-4 sm:grid-cols-[1fr_auto_10rem]">
                    <span className="font-medium">{name}</span>
                    <label className="flex items-center gap-2 text-sm text-muted-foreground">
                      <span className="sm:hidden">{t('deliveryEnabled')}</span>
                      <Switch
                        checked={row.enabled}
                        onCheckedChange={enabled => update(id, { enabled })}
                        aria-label={`${t('deliveryEnabled')}: ${name}`}
                      />
                    </label>
                    <div className="col-span-2 sm:col-span-1">
                      <div className="relative">
                        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">$</span>
                        <Input
                          inputMode="decimal"
                          value={row.price}
                          onChange={event => update(id, { price: event.target.value })}
                          placeholder="0.00"
                          aria-label={`${t('deliveryPrice')}: ${name}`}
                          aria-invalid={error}
                          className={error ? 'pl-7 border-destructive' : 'pl-7'}
                        />
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>
          <p className="text-sm text-muted-foreground">{t('deliveryHint')}</p>
          <Button onClick={handleSave} disabled={saving} className="gap-2">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {tCommon('save')}
          </Button>
        </div>
      )}
    </div>
  )
}
