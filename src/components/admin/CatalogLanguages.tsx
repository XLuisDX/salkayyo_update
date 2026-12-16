'use client'

import { useLocale, useTranslations } from 'next-intl'
import { z } from 'zod'
import { Check } from 'lucide-react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { translationComplete, type CatalogTranslations } from '@/lib/catalog'

const languages = ['es', 'en'] as const
const copy = z.object({ name: z.string().trim(), description: z.string().trim() })

export function translationsSchema(product: boolean, message: string) {
  return z.object({ es: copy, en: copy }).refine(
    value => languages.some(lang => translationComplete(value[lang], product)), message
  )
}

export function LanguageStatus({ value, product = false }: {
  value?: CatalogTranslations
  product?: boolean
}) {
  const t = useTranslations('admin')
  const missing = languages.filter(lang => !value || !translationComplete(value[lang], product))
  return (
    <span className={`inline-flex rounded-md px-2 py-1 text-xs font-medium not-italic ${missing.length
      ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-900'}`}>
      {!value ? t('reviewLanguage') : missing.length
        ? t('missingLanguage', { language: missing.join(', ').toUpperCase() }) : 'ES · EN'}
    </span>
  )
}

export function CatalogLanguages({ value, onChange, product = false, error, legacy }: {
  value: CatalogTranslations
  onChange: (next: CatalogTranslations) => void
  product?: boolean
  legacy: boolean
  error?: string
}) {
  const t = useTranslations('admin')
  const locale = useLocale() === 'en' ? 'en' : 'es'
  const initial = value[locale].name ? locale : value.es.name ? 'es' : value.en.name ? 'en' : locale
  return (
    <Tabs defaultValue={initial}>
      <TabsList className="grid w-full grid-cols-2">
        {languages.map(lang => (
          <TabsTrigger key={lang} value={lang} className="gap-2">
            {lang === 'es' ? 'Español' : 'English'}
            {translationComplete(value[lang], product) && <Check className="size-4 text-emerald-600" />}
          </TabsTrigger>
        ))}
      </TabsList>
      <p className="mt-2 text-xs text-muted-foreground">{legacy ? t('legacyLanguage') : t('languageHint')}</p>
      {languages.map(lang => (
        <TabsContent key={lang} value={lang} className="space-y-3">
          <div className="space-y-2">
            <Label htmlFor={`name-${lang}`}>{t(product ? 'productTitle' : 'categoryName')}</Label>
            <Input id={`name-${lang}`} lang={lang} value={value[lang].name}
              onChange={e => onChange({ ...value, [lang]: { ...value[lang], name: e.target.value } })} />
          </div>
          <div className="space-y-2">
            <Label htmlFor={`description-${lang}`}>{t(product ? 'productDescription' : 'categoryDescription')}</Label>
            <Textarea id={`description-${lang}`} lang={lang} rows={product ? 4 : 3}
              value={value[lang].description}
              onChange={e => onChange({ ...value, [lang]: { ...value[lang], description: e.target.value } })} />
          </div>
        </TabsContent>
      ))}
      {error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
    </Tabs>
  )
}
