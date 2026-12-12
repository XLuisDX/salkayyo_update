import es from '@/messages/es.json'
import en from '@/messages/en.json'
import {
  HOME_LOCALES, HOME_STAT_KEYS, HOME_TEXT_KEYS,
  type HomeContent, type HomeLocale, type HomeStats, type HomeTexts,
} from '@/lib/home-content'

/** The home page texts before any admin edits: the current translations. */
function textsFrom(m: typeof es): HomeTexts {
  return {
    heroBadge: m.hero.badge,
    heroTitle1: m.hero.title1,
    heroTitle2: m.hero.title2,
    heroTitle3: m.hero.title3,
    heroSubtitle: m.hero.subtitle,
    stat1Label: m.hero.stats.products,
    stat2Label: m.hero.stats.delivery,
    stat3Label: m.hero.stats.customers,
    categoriesBadge: m.categories.shopByCategory,
    categoriesTitle: m.categories.title,
    categoriesSubtitle: m.categories.subtitle,
    featuredBadge: m.products.curatedSelection,
    featuredTitle: m.products.featured,
    featuredSubtitle: m.products.featuredSubtitle,
    newsletterBadge: m.newsletter.badge,
    newsletterTitle: m.newsletter.title,
    newsletterTitleHighlight: m.newsletter.titleHighlight,
    newsletterSubtitle: m.newsletter.subtitle,
    newsletterDisclaimer: m.newsletter.disclaimer,
  }
}

export const DEFAULT_HOME_TEXTS: Record<HomeLocale, HomeTexts> = { es: textsFrom(es), en: textsFrom(en) }
export const DEFAULT_HOME_STATS: HomeStats = { stat1Value: '500+', stat2Value: '24h', stat3Value: '5K+' }

function storedString(source: unknown, key: string): string | undefined {
  if (!source || typeof source !== 'object') return undefined
  const value = (source as Record<string, unknown>)[key]
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

/** Merges the stored `settings/homeContent` document over the defaults for one locale. */
export function resolveHomeContent(stored: unknown, locale: string): HomeContent {
  const lang: HomeLocale = (HOME_LOCALES as readonly string[]).includes(locale) ? (locale as HomeLocale) : 'es'
  const doc = stored && typeof stored === 'object' ? (stored as Record<string, unknown>) : {}
  const texts = doc.texts && typeof doc.texts === 'object' ? (doc.texts as Record<string, unknown>)[lang] : undefined
  const resolved = {} as HomeContent
  for (const key of HOME_TEXT_KEYS) resolved[key] = storedString(texts, key) ?? DEFAULT_HOME_TEXTS[lang][key]
  for (const key of HOME_STAT_KEYS) resolved[key] = storedString(doc.stats, key) ?? DEFAULT_HOME_STATS[key]
  return resolved
}
