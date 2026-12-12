'use client'

import { useCallback, useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { motion } from 'framer-motion'
import { ExternalLink, Loader2, Save } from 'lucide-react'
import { toast } from 'sonner'
import { auth } from '@/firebase/config'
import { Link } from '@/i18n/routing'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  HOME_LOCALES, HOME_SECTIONS, MAX_STAT_LENGTH, MAX_TEXT_LENGTH, MULTILINE_FIELDS,
  type HomeLocale, type HomeStatKey, type HomeStats, type HomeTextKey, type HomeTexts,
} from '@/lib/home-content'

type Texts = Record<HomeLocale, Partial<HomeTexts>>
interface Defaults { texts: Record<HomeLocale, HomeTexts>; stats: HomeStats }

async function adminRequest(method: 'GET' | 'PUT', body?: object) {
  const token = await auth.currentUser?.getIdToken()
  if (!token) throw new Error('Not signed in')
  const response = await fetch('/api/admin/home-content', {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!response.ok) throw new Error(`Home content request failed (${response.status})`)
  return response.json()
}

export default function AdminHomeContentPage() {
  const t = useTranslations('admin.homeContent')
  const [texts, setTexts] = useState<Texts>({ es: {}, en: {} })
  const [stats, setStats] = useState<Partial<HomeStats>>({})
  const [defaults, setDefaults] = useState<Defaults | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    try {
      const data = await adminRequest('GET')
      setTexts(data.texts)
      setStats(data.stats)
      setDefaults(data.defaults)
    } catch (error) {
      console.error('Error loading home content:', error)
      toast.error(t('loadError'))
    } finally {
      setLoading(false)
    }
  }, [t])

  useEffect(() => {
    void load()
  }, [load])

  const setText = (locale: HomeLocale, key: HomeTextKey, value: string) =>
    setTexts(current => ({ ...current, [locale]: { ...current[locale], [key]: value } }))

  const handleSave = async () => {
    setSaving(true)
    try {
      await adminRequest('PUT', { texts, stats })
      toast.success(t('saved'))
    } catch (error) {
      console.error('Error saving home content:', error)
      toast.error(t('saveError'))
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!defaults) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 min-h-[60vh]">
        <p className="text-muted-foreground">{t('loadError')}</p>
        <Button variant="outline" onClick={() => { setLoading(true); void load() }}>{t('retry')}</Button>
      </div>
    )
  }

  const textField = (key: HomeTextKey, label: string) => (
    <div key={key} className="space-y-2">
      <Label className="text-sm font-medium">{label}</Label>
      <div className="grid gap-3 sm:grid-cols-2">
        {HOME_LOCALES.map(locale => {
          const id = `${key}-${locale}`
          const props = {
            id,
            value: texts[locale][key] ?? '',
            placeholder: defaults.texts[locale][key],
            maxLength: MAX_TEXT_LENGTH,
            onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
              setText(locale, key, event.target.value),
          }
          return (
            <div key={locale} className="space-y-1">
              <Label htmlFor={id} className="text-xs uppercase tracking-wider text-muted-foreground">
                {t(locale === 'es' ? 'spanish' : 'english')}
              </Label>
              {MULTILINE_FIELDS.has(key) ? <Textarea rows={3} {...props} /> : <Input {...props} />}
            </div>
          )
        })}
      </div>
    </div>
  )

  const statField = (value: HomeStatKey, label: HomeTextKey, index: number) => (
    <div key={value} className="space-y-3 rounded-xl border p-4">
      <p className="text-sm font-medium">{t('statTitle', { n: index + 1 })}</p>
      <div className="space-y-1 sm:max-w-[200px]">
        <Label htmlFor={value} className="text-xs uppercase tracking-wider text-muted-foreground">
          {t('statValue')}
        </Label>
        <Input
          id={value}
          value={stats[value] ?? ''}
          placeholder={defaults.stats[value]}
          maxLength={MAX_STAT_LENGTH}
          onChange={event => setStats(current => ({ ...current, [value]: event.target.value }))}
        />
      </div>
      {textField(label, t('statLabel'))}
    </div>
  )

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <motion.h1
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-2xl lg:text-3xl font-bold"
          >
            {t('title')}
          </motion.h1>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.1 }}
            className="text-muted-foreground mt-1 max-w-2xl"
          >
            {t('subtitle')}
          </motion.p>
        </div>
        <div className="flex gap-2">
          <Link href="/" target="_blank">
            <Button variant="outline" className="gap-2">
              <ExternalLink className="h-4 w-4" />
              {t('viewHome')}
            </Button>
          </Link>
          <Button onClick={handleSave} disabled={saving} className="gap-2">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {saving ? t('saving') : t('save')}
          </Button>
        </div>
      </div>

      {HOME_SECTIONS.map((section, index) => (
        <motion.div
          key={section.id}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 + index * 0.05 }}
        >
          <Card>
            <CardHeader>
              <CardTitle>{t(`sections.${section.id}`)}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {section.fields.map(key => textField(key, t(`fields.${key}`)))}
              {section.stats && (
                <div className="grid gap-4 lg:grid-cols-3">
                  {section.stats.map((stat, i) => statField(stat.value, stat.label, i))}
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      ))}

      <div className="flex justify-end">
        <Button onClick={handleSave} disabled={saving} className="gap-2">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {saving ? t('saving') : t('save')}
        </Button>
      </div>
    </div>
  )
}
