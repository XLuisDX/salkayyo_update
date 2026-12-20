'use client'

import { useTranslations } from 'next-intl'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Home, MapPin, Pencil, Phone, Tag, User } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { isMunicipalityId, MUNICIPALITIES, municipalityName } from '@/lib/delivery'

/** The recipient of a guest order (no account, so nothing is saved). */
export interface GuestRecipient {
  fullName: string
  reference: string
  address: string
  municipality: string
  phone: string
}

// Same rules as the recipient form (components/forms/RecipientForm.tsx) and
// the server (guestRecipientInput in app/api/orders/_order.ts).
function createSchema(tv: ReturnType<typeof useTranslations>, t: ReturnType<typeof useTranslations>) {
  return z.object({
    fullName: z.string().trim().min(2, tv('minLength', { min: 2 })).max(100),
    reference: z.string()
      .min(11, tv('idExactDigits', { count: 11 }))
      .max(11, tv('idExactDigits', { count: 11 }))
      .regex(/^\d{11}$/, tv('idDigitsOnly', { count: 11 })),
    address: z.string().trim().min(5, tv('minLength', { min: 5 })).max(200),
    municipality: z.string().refine(isMunicipalityId, t('municipalityRequired')),
    phone: z.string().trim().min(7, tv('minLength', { min: 7 })).max(30),
  })
}

interface GuestRecipientFormProps {
  /** The confirmed recipient, or null while it's being filled in. */
  value: GuestRecipient | null
  onChange: (recipient: GuestRecipient | null) => void
  disabled?: boolean
}

export function GuestRecipientForm({ value, onChange, disabled }: GuestRecipientFormProps) {
  const t = useTranslations('recipients')
  const tCheckout = useTranslations('checkout')
  const tv = useTranslations('validation')
  const form = useForm<GuestRecipient>({
    resolver: zodResolver(createSchema(tv, t)),
    defaultValues: value ?? { fullName: '', reference: '', address: '', municipality: '', phone: '' },
  })

  if (value) {
    return (
      <div className="flex items-start justify-between gap-4 rounded-xl border p-4">
        <div className="space-y-1 text-sm">
          <p className="font-medium">{value.fullName}</p>
          <p className="text-muted-foreground">{value.address}</p>
          <p className="text-muted-foreground">{municipalityName(value.municipality)}</p>
          <p className="text-muted-foreground">{value.phone}</p>
        </div>
        <Button type="button" variant="outline" size="sm" className="gap-2" disabled={disabled}
          onClick={() => onChange(null)}>
          <Pencil className="h-4 w-4" />
          {tCheckout('guestChange')}
        </Button>
      </div>
    )
  }

  const inputClass = 'h-12 pl-12 rounded-xl bg-muted/50 border-0 focus-visible:ring-accent'
  const icon = 'absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground'

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onChange)} className="space-y-4" noValidate>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField control={form.control} name="fullName" render={({ field }) => (
            <FormItem>
              <FormLabel>{t('fullName')}</FormLabel>
              <FormControl>
                <div className="relative">
                  <User className={icon} />
                  <Input autoComplete="name" className={inputClass} {...field} />
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )} />
          <FormField control={form.control} name="reference" render={({ field }) => (
            <FormItem>
              <FormLabel>{t('reference')}</FormLabel>
              <FormControl>
                <div className="relative">
                  <Tag className={icon} />
                  <Input inputMode="numeric" maxLength={11} placeholder="12345678901" className={inputClass} {...field} />
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )} />
        </div>

        <FormField control={form.control} name="address" render={({ field }) => (
          <FormItem>
            <FormLabel>{t('address')}</FormLabel>
            <FormControl>
              <div className="relative">
                <Home className={icon} />
                <Input placeholder={t('addressPlaceholder')} className={inputClass} {...field} />
              </div>
            </FormControl>
            <FormMessage />
          </FormItem>
        )} />

        <FormField control={form.control} name="municipality" render={({ field }) => (
          <FormItem>
            <FormLabel>{t('municipality')}</FormLabel>
            <Select value={field.value} onValueChange={field.onChange}>
              <FormControl>
                <SelectTrigger className="h-12 rounded-xl bg-muted/50 border-0 focus:ring-accent">
                  <MapPin className="h-4 w-4 text-muted-foreground" />
                  <SelectValue placeholder={t('municipalityPlaceholder')} />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                {MUNICIPALITIES.map(({ id, name }) => (
                  <SelectItem key={id} value={id}>{name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">{t('deliveryArea')}</p>
            <FormMessage />
          </FormItem>
        )} />

        <FormField control={form.control} name="phone" render={({ field }) => (
          <FormItem>
            <FormLabel>{t('phone')}</FormLabel>
            <FormControl>
              <div className="relative">
                <Phone className={icon} />
                <Input type="tel" autoComplete="tel" placeholder="+53 5 123 4567" className={inputClass} {...field} />
              </div>
            </FormControl>
            <FormMessage />
          </FormItem>
        )} />

        <Button type="submit" className="w-full" disabled={disabled}>
          {tCheckout('guestContinue')}
        </Button>
      </form>
    </Form>
  )
}
