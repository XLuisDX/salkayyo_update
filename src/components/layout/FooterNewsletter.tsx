'use client'

import { useTranslations } from 'next-intl'
import { Loader2, Send } from 'lucide-react'
import { useNewsletterSignup } from '@/hooks/useNewsletterSignup'

export function FooterNewsletter() {
  const t = useTranslations()
  const { email, setEmail, loading, handleSubmit } = useNewsletterSignup()

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <label htmlFor="footer-newsletter-email" className="block text-sm font-medium">
        {t('footer.subscribeTitle')}
      </label>
      <div className="flex max-w-md gap-2">
        <input
          id="footer-newsletter-email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={t('newsletter.placeholder')}
          className="min-w-0 flex-1 bg-background border border-border px-4 py-2 text-sm rounded-full focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
        />
        <button
          type="submit"
          disabled={loading}
          aria-label={t('newsletter.subscribe')}
          title={t('newsletter.subscribe')}
          className="flex size-10 shrink-0 items-center justify-center bg-foreground text-background rounded-full hover:scale-105 transition-transform disabled:opacity-60"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </button>
      </div>
    </form>
  )
}
