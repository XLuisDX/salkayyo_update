'use client'

import { useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { motion } from 'framer-motion'
import { Loader2, MapPin, User, Phone, Home, ArrowRight, Tag } from 'lucide-react'
import { useRouter } from '@/i18n/routing'
import { useAuth } from '@/context/AuthContext'
import { Recipient } from '@/types'
import { getErrorMessage } from '@/lib/utils'
import { RecipientsService } from '@/services/recipients.service'
import { safeReturnTo } from '@/lib/return-to'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  DELIVERY_COUNTRY,
  DELIVERY_PROVINCE,
  isMunicipalityId,
  MUNICIPALITIES,
  municipalityName,
} from '@/lib/delivery'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { toast } from 'sonner'

function createRecipientSchema(tv: ReturnType<typeof useTranslations>, t: ReturnType<typeof useTranslations>) {
  return z.object({
    fullName: z.string().min(2, tv('minLength', { min: 2 })),
    reference: z.string()
      .min(11, tv('idExactDigits', { count: 11 }))
      .max(11, tv('idExactDigits', { count: 11 }))
      .regex(/^\d{11}$/, tv('idDigitsOnly', { count: 11 })),
    address: z.string().min(5, tv('minLength', { min: 5 })),
    municipality: z.string().refine(isMunicipalityId, t('municipalityRequired')),
    phone: z.string().min(7, tv('minLength', { min: 7 })),
    isDefault: z.boolean(),
  })
}

type RecipientFormValues = z.input<ReturnType<typeof createRecipientSchema>>

interface RecipientFormProps {
  recipient?: Recipient
  onSuccess?: () => void
}

export function RecipientForm({ recipient, onSuccess }: RecipientFormProps) {
  const t = useTranslations('recipients')
  const tCommon = useTranslations('common')
  const tv = useTranslations('validation')
  const router = useRouter()
  const { user } = useAuth()
  const [loading, setLoading] = useState(false)
  // e.g. ?returnTo=/checkout when the buyer came to complete the address mid-checkout.
  const returnTo = safeReturnTo(useSearchParams().get('returnTo'))

  const isEditing = !!recipient

  const form = useForm<RecipientFormValues>({
    resolver: zodResolver(createRecipientSchema(tv, t)),
    defaultValues: {
      fullName: recipient?.fullName || '',
      reference: recipient?.reference || '',
      address: recipient?.address || '',
      // Older recipients have no municipality: they must pick one before ordering.
      municipality: isMunicipalityId(recipient?.municipality) ? recipient.municipality : '',
      phone: recipient?.phone || '',
      isDefault: recipient?.isDefault || false,
    },
  })

  const onSubmit = async (values: RecipientFormValues) => {
    if (!user) return
    // Delivery is only within Cienfuegos: province and country are fixed, and the
    // municipality doubles as the city so existing address displays keep working.
    const data = {
      ...values,
      city: municipalityName(values.municipality) ?? '',
      state: DELIVERY_PROVINCE,
      country: DELIVERY_COUNTRY,
      zipCode: '',
    }

    setLoading(true)

    try {
      if (isEditing && recipient) {
        await RecipientsService.update(recipient.id, data)
        toast.success(t('updateSuccess'))
      } else {
        await RecipientsService.create(user.id, data)
        toast.success(t('addSuccess'))
      }

      if (onSuccess) {
        onSuccess()
      } else {
        router.push(returnTo ?? '/recipients')
      }
    } catch (error: unknown) {
      console.error('Recipient error:', error)
      toast.error(getErrorMessage(error))
    } finally {
      setLoading(false)
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >
      <div className="bg-card rounded-2xl border border-border p-6 md:p-8">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8 pb-6 border-b border-border">
          <div className="h-12 w-12 rounded-xl bg-accent/10 flex items-center justify-center">
            <MapPin className="h-5 w-5 text-accent" />
          </div>
          <div>
            <h2 className="text-xl font-semibold">{isEditing ? t('edit') : t('add')}</h2>
            <p className="text-sm text-muted-foreground">
              {isEditing ? t('updateAddressDetails') : t('addNewAddressDetails')}
            </p>
          </div>
        </div>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            {/* Full Name & Reference */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="fullName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-sm font-medium">{t('fullName')}</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <User className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          placeholder="John Doe"
                          className="h-12 pl-12 rounded-xl bg-muted/50 border-0 focus-visible:ring-accent"
                          {...field}
                        />
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="reference"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-sm font-medium">{t('reference')}</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <Tag className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          placeholder="12345678901"
                          maxLength={11}
                          className="h-12 pl-12 rounded-xl bg-muted/50 border-0 focus-visible:ring-accent"
                          {...field}
                        />
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Address */}
            <FormField
              control={form.control}
              name="address"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-sm font-medium">{t('address')}</FormLabel>
                  <FormControl>
                    <div className="relative">
                      <Home className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        placeholder={t('addressPlaceholder')}
                        className="h-12 pl-12 rounded-xl bg-muted/50 border-0 focus-visible:ring-accent"
                        {...field}
                      />
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Municipality (province and country are fixed: Cienfuegos, Cuba) */}
            <FormField
              control={form.control}
              name="municipality"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-sm font-medium">{t('municipality')}</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className="h-12 rounded-xl bg-muted/50 border-0 focus:ring-accent">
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
              )}
            />

            {/* Phone */}
            <FormField
              control={form.control}
              name="phone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-sm font-medium">{t('phone')}</FormLabel>
                  <FormControl>
                    <div className="relative">
                      <Phone className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        placeholder="+53 5 123 4567"
                        className="h-12 pl-12 rounded-xl bg-muted/50 border-0 focus-visible:ring-accent"
                        {...field}
                      />
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Set as Default */}
            <FormField
              control={form.control}
              name="isDefault"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center space-x-3 space-y-0 rounded-xl bg-muted/30 p-4">
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      className="data-[state=checked]:bg-accent data-[state=checked]:border-accent"
                    />
                  </FormControl>
                  <div className="space-y-0.5">
                    <FormLabel className="font-medium cursor-pointer">
                      {t('setDefault')}
                    </FormLabel>
                    <p className="text-sm text-muted-foreground">
                      Use this address as your default shipping destination
                    </p>
                  </div>
                </FormItem>
              )}
            />

            {/* Actions */}
            <div className="flex flex-col sm:flex-row gap-3 pt-4">
              <Button
                type="submit"
                className="flex-1 h-12 rounded-xl font-semibold bg-accent text-accent-foreground hover:bg-accent/90 btn-shine"
                disabled={loading}
              >
                {loading ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <>
                    {tCommon('save')}
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </>
                )}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="flex-1 h-12 rounded-xl font-medium"
                onClick={() => router.back()}
              >
                {tCommon('cancel')}
              </Button>
            </div>
          </form>
        </Form>
      </div>
    </motion.div>
  )
}
