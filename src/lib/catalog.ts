type Copy = { name: string; description: string }
export type CatalogTranslations = Record<'es' | 'en', Copy>
type Entry = {
  translations?: CatalogTranslations
  name?: string
  title?: string
  description?: string
}

export function editableTranslations(entry?: Entry): CatalogTranslations {
  return {
    es: entry?.translations?.es ?? {
      name: entry?.translations ? '' : entry?.name ?? entry?.title ?? '',
      description: entry?.translations ? '' : entry?.description ?? '',
    },
    en: entry?.translations?.en ?? { name: '', description: '' },
  }
}

export function catalogText(entry: Entry, locale: string): Copy {
  const primary = entry.translations?.[locale === 'es' ? 'es' : 'en']
  const fallback = entry.translations?.[locale === 'es' ? 'en' : 'es']
  return {
    name: primary?.name || fallback?.name || entry.name || entry.title || '',
    description: primary?.description || fallback?.description || entry.description || '',
  }
}

export function matchesCatalog(entry: Entry, query: string) {
  const term = query.trim().toLowerCase()
  return ['es', 'en'].some(locale => {
    const text = catalogText(entry, locale)
    return text.name.toLowerCase().includes(term) || text.description.toLowerCase().includes(term)
  })
}

export function translationComplete(copy: Copy, requireDescription: boolean) {
  return Boolean(copy.name.trim() && (!requireDescription || copy.description.trim()))
}

export function categorySlug(name: string) {
  return name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}
