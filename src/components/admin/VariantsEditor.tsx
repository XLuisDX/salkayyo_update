'use client'

import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { Plus, Trash2 } from 'lucide-react'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  DEFAULT_VARIANT_LABEL,
  MAX_VARIANT_OPTIONS,
  type ProductVariant,
  type ProductVariants,
} from '@/lib/variants'

const NO_IMAGE = '__none__'

const text = z.object({ es: z.string(), en: z.string() })

/** Form schema for the product's options; messages come from the `admin` namespace. */
export function variantsSchema(t: (key: 'variantNameRequired' | 'variantNameDuplicate') => string) {
  return z.object({
    label: text,
    options: z.array(z.object({
      id: z.string().min(1),
      name: text,
      image: z.string().optional(),
      available: z.boolean(),
    })).max(MAX_VARIANT_OPTIONS),
  }).nullable().superRefine((value, ctx) => {
    const names = (value?.options ?? []).map(option => (option.name.es.trim() || option.name.en.trim()).toLowerCase())
    if (names.some(name => !name)) ctx.addIssue({ code: 'custom', message: t('variantNameRequired') })
    else if (new Set(names).size !== names.length) ctx.addIssue({ code: 'custom', message: t('variantNameDuplicate') })
  })
}

interface VariantsEditorProps {
  value: ProductVariants | null
  onChange: (value: ProductVariants | null) => void
  /** The product's photos; each option can point at one of them. */
  images: string[]
  error?: string
}

export function VariantsEditor({ value, onChange, images, error }: VariantsEditorProps) {
  const t = useTranslations('admin')
  const options = value?.options ?? []
  const label = value?.label ?? DEFAULT_VARIANT_LABEL

  const setOptions = (next: ProductVariant[]) => onChange(next.length ? { label, options: next } : null)
  const updateOption = (id: string, patch: Partial<ProductVariant>) =>
    setOptions(options.map(option => (option.id === id ? { ...option, ...patch } : option)))

  const addOption = () => setOptions([
    ...options,
    { id: crypto.randomUUID().slice(0, 8), name: { es: '', en: '' }, available: true },
  ])

  return (
    <div className="space-y-4 rounded-xl border p-4">
      <div>
        <Label className="text-base font-medium">{t('productVariants')}</Label>
        <p className="text-sm text-muted-foreground">{t('productVariantsHelp')}</p>
      </div>

      {options.length > 0 && (
        <>
          <div className="space-y-2">
            <Label>{t('variantLabel')}</Label>
            <div className="grid gap-2 sm:grid-cols-2">
              <Input
                aria-label={t('variantLabelEs')}
                placeholder={t('variantLabelEs')}
                value={label.es}
                onChange={(e) => onChange({ label: { ...label, es: e.target.value }, options })}
              />
              <Input
                aria-label={t('variantLabelEn')}
                placeholder={t('variantLabelEn')}
                value={label.en}
                onChange={(e) => onChange({ label: { ...label, en: e.target.value }, options })}
              />
            </div>
          </div>

          <ul className="space-y-3">
            {options.map((option, index) => {
              const image = option.image && images.includes(option.image) ? option.image : undefined
              return (
                <li
                  key={option.id}
                  className="grid grid-cols-[auto_1fr_auto] items-center gap-2 rounded-lg bg-muted/40 p-2 sm:grid-cols-[auto_1fr_1fr_auto_auto]"
                >
                  <Select
                    value={image ?? NO_IMAGE}
                    onValueChange={(next) => updateOption(option.id, { image: next === NO_IMAGE ? undefined : next })}
                  >
                    <SelectTrigger className="h-10 w-[4.5rem] px-2" aria-label={t('variantImage')}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NO_IMAGE}>{t('variantNoImage')}</SelectItem>
                      {images.map((url, imageIndex) => (
                        <SelectItem key={url} value={url}>
                          <span className="relative block h-7 w-7 overflow-hidden rounded">
                            <Image src={url} alt={`${t('variantImage')} ${imageIndex + 1}`} fill sizes="28px" className="object-cover" />
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Input
                    aria-label={`${t('variantNameEs')} ${index + 1}`}
                    placeholder={t('variantNameEs')}
                    value={option.name.es}
                    onChange={(e) => updateOption(option.id, { name: { ...option.name, es: e.target.value } })}
                  />
                  <Input
                    aria-label={`${t('variantNameEn')} ${index + 1}`}
                    placeholder={t('variantNameEn')}
                    value={option.name.en}
                    onChange={(e) => updateOption(option.id, { name: { ...option.name, en: e.target.value } })}
                    className="col-start-2 row-start-2 sm:col-start-auto sm:row-start-auto"
                  />

                  <label className="col-start-3 row-start-2 flex items-center gap-2 text-sm sm:col-start-auto sm:row-start-auto">
                    <Switch
                      checked={option.available}
                      onCheckedChange={(available) => updateOption(option.id, { available })}
                    />
                    <span className="hidden sm:inline">{t('variantAvailable')}</span>
                  </label>

                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={t('removeVariant')}
                    className="col-start-3 row-start-1 text-muted-foreground hover:text-destructive sm:col-start-auto sm:row-start-auto"
                    onClick={() => setOptions(options.filter(other => other.id !== option.id))}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </li>
              )
            })}
          </ul>
        </>
      )}

      {error && <p className="text-sm text-destructive">{error}</p>}

      <Button
        type="button"
        variant="outline"
        size="sm"
        className="gap-2"
        onClick={addOption}
        disabled={options.length >= MAX_VARIANT_OPTIONS}
      >
        <Plus className="h-4 w-4" />
        {t('addVariant')}
      </Button>
    </div>
  )
}
