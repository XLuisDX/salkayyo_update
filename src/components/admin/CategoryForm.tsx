'use client'

import { useRef, useEffect } from 'react'
import { useTranslations } from 'next-intl'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { CatalogLanguages, translationsSchema } from './CatalogLanguages'
import { editableTranslations, catalogText, categorySlug } from '@/lib/catalog'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ImageUpload } from '@/components/admin/ImageUpload'
import { Category, CategoryCreateData } from '@/types'
import { StorageService } from '@/services/storage.service'

function createCategorySchema(tv: ReturnType<typeof useTranslations>) {
  return z.object({
    translations: translationsSchema(false, tv('categoryLanguage')),
    slug: z.string().trim().min(1, tv('required')),
    image: z.string().optional(),
  })
}

type CategoryFormData = z.infer<ReturnType<typeof createCategorySchema>>

interface CategoryFormProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  category?: Category | null
  onSubmit: (data: CategoryCreateData, id?: string) => Promise<void>
}


export function CategoryForm({
  open,
  onOpenChange,
  category,
  onSubmit,
}: CategoryFormProps) {
  const t = useTranslations('admin')
  const tCommon = useTranslations('common')
  const tv = useTranslations('validation')

  const {
    register,
    handleSubmit,
    control,
    setValue,
    reset,
    formState: { errors, dirtyFields, isSubmitting },
  } = useForm<CategoryFormData>({
    resolver: zodResolver(createCategorySchema(tv)),
    defaultValues: {
      translations: editableTranslations(),
      slug: '',
      image: '',
    },
  })

  const names = useWatch({ control, name: 'translations' })
  const nameValue = names.en.name.trim() || names.es.name
  const imageValue = useWatch({ control, name: 'image' })

  useEffect(() => {
    if (category) {
      reset({
        translations: editableTranslations(category),
        slug: category.slug,
        image: category.image || '',
      })
    } else {
      reset({
        translations: editableTranslations(),
        slug: '',
        image: '',
      })
    }
  }, [category, reset])

  useEffect(() => {
    if (!category && !dirtyFields.slug) {
      setValue('slug', categorySlug(nameValue))
    }
  }, [nameValue, category, dirtyFields.slug, setValue])

  const handleFormSubmit = async (data: CategoryFormData) => {
    const text = catalogText(data, 'es')
    await onSubmit({ ...data, name: text.name, description: text.description }, uploadId.current)
    onOpenChange(false)
    reset()
  }

  const uploadId = useRef<string | undefined>(undefined)
  useEffect(() => {
    if (!open) uploadId.current = undefined
  }, [open])

  const handleImageUpload = async (file: File): Promise<string> => {
    const id = category?.id ?? (uploadId.current ??= crypto.randomUUID())
    return StorageService.uploadCategoryImage(file, id)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px] max-h-[95vh] overflow-y-auto" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>
            {category ? t('editCategory') : t('newCategory')}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-6">
          {/* Image */}
          <div className="space-y-2">
            <Label>{t('categoryImage')}</Label>
            <ImageUpload
              value={imageValue || ''}
              onChange={(value) => setValue('image', value as string)}
              onUpload={handleImageUpload}
            />
          </div>

          <Controller
            name="translations"
            control={control}
            render={({ field, fieldState }) => (
              <CatalogLanguages value={field.value} onChange={field.onChange}
                legacy={Boolean(category && !category?.translations)} error={fieldState.error?.message} />
            )}
          />

          {/* Slug */}
          <div className="space-y-2">
            <Label htmlFor="slug">{t('categorySlug')}</Label>
            <Input
              id="slug"
              {...register('slug')}
              placeholder="category-slug"
            />
            {errors.slug && (
              <p className="text-sm text-destructive">{errors.slug.message}</p>
            )}
          </div>


          {/* Actions */}
          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              {tCommon('cancel')}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {category ? tCommon('update') : tCommon('create')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
