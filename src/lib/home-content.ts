import { z } from 'zod'

/**
 * Home page texts the admin can edit (Admin → Home page). Stored in Firestore at
 * `settings/homeContent` as { texts: { es, en }, stats }; a missing or blank
 * field falls back to the default from src/messages (see home-content-defaults).
 * This module has no message imports so the admin page can use it client-side.
 */
export const HOME_LOCALES = ['es', 'en'] as const
export type HomeLocale = (typeof HOME_LOCALES)[number]

export const HOME_TEXT_KEYS = [
  'heroBadge', 'heroTitle1', 'heroTitle2', 'heroTitle3', 'heroSubtitle',
  'stat1Label', 'stat2Label', 'stat3Label',
  'categoriesBadge', 'categoriesTitle', 'categoriesSubtitle',
  'featuredBadge', 'featuredTitle', 'featuredSubtitle',
  'newsletterBadge', 'newsletterTitle', 'newsletterTitleHighlight', 'newsletterSubtitle', 'newsletterDisclaimer',
] as const
export type HomeTextKey = (typeof HOME_TEXT_KEYS)[number]

/** Hero stat figures ("500+", "24h"): the same in every language. */
export const HOME_STAT_KEYS = ['stat1Value', 'stat2Value', 'stat3Value'] as const
export type HomeStatKey = (typeof HOME_STAT_KEYS)[number]

export type HomeTexts = Record<HomeTextKey, string>
export type HomeStats = Record<HomeStatKey, string>
/** Everything one locale's home page renders. */
export type HomeContent = HomeTexts & HomeStats

/** Admin form layout: fields per home section, in page order. */
export const HOME_SECTIONS: ReadonlyArray<{
  id: 'hero' | 'categories' | 'featured' | 'newsletter'
  fields: readonly HomeTextKey[]
  stats?: ReadonlyArray<{ value: HomeStatKey; label: HomeTextKey }>
}> = [
  {
    id: 'hero',
    fields: ['heroBadge', 'heroTitle1', 'heroTitle2', 'heroTitle3', 'heroSubtitle'],
    stats: [
      { value: 'stat1Value', label: 'stat1Label' },
      { value: 'stat2Value', label: 'stat2Label' },
      { value: 'stat3Value', label: 'stat3Label' },
    ],
  },
  { id: 'categories', fields: ['categoriesBadge', 'categoriesTitle', 'categoriesSubtitle'] },
  { id: 'featured', fields: ['featuredBadge', 'featuredTitle', 'featuredSubtitle'] },
  {
    id: 'newsletter',
    fields: ['newsletterBadge', 'newsletterTitle', 'newsletterTitleHighlight', 'newsletterSubtitle', 'newsletterDisclaimer'],
  },
]

export const MULTILINE_FIELDS: ReadonlySet<HomeTextKey> = new Set<HomeTextKey>([
  'heroSubtitle', 'categoriesSubtitle', 'featuredSubtitle', 'newsletterSubtitle',
])

export const MAX_TEXT_LENGTH = 500
export const MAX_STAT_LENGTH = 20

const text = z.string().max(MAX_TEXT_LENGTH)
const textsShape = Object.fromEntries(HOME_TEXT_KEYS.map(key => [key, text.optional()])) as Record<HomeTextKey, z.ZodOptional<typeof text>>
const stat = z.string().max(MAX_STAT_LENGTH)
const statsShape = Object.fromEntries(HOME_STAT_KEYS.map(key => [key, stat.optional()])) as Record<HomeStatKey, z.ZodOptional<typeof stat>>

const input = z.object({
  texts: z.object({ es: z.object(textsShape).strict(), en: z.object(textsShape).strict() }).strict(),
  stats: z.object(statsShape).strict(),
}).strict()

export interface StoredHomeContent {
  texts: Record<HomeLocale, Partial<HomeTexts>>
  stats: Partial<HomeStats>
}

function withoutBlanks<T extends Record<string, string | undefined>>(values: T) {
  return Object.fromEntries(
    Object.entries(values).flatMap(([key, value]) => (value?.trim() ? [[key, value.trim()]] : []))
  ) as Partial<Record<keyof T, string>>
}

/** Validates what the admin form sends. Blank fields are dropped (= use the default). */
export function parseHomeContentInput(body: unknown): StoredHomeContent | null {
  const parsed = input.safeParse(body)
  if (!parsed.success) return null
  return {
    texts: { es: withoutBlanks(parsed.data.texts.es), en: withoutBlanks(parsed.data.texts.en) },
    stats: withoutBlanks(parsed.data.stats),
  }
}
