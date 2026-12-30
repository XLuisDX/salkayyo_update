'use client'

import { useState, type FormEvent } from 'react'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'

/** State and submit handler for a newsletter form (home page and footer). */
export function useNewsletterSignup() {
  const t = useTranslations('newsletter')
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!email || loading) return

    setLoading(true)
    try {
      const response = await fetch('/api/email/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })
      if (!response.ok) throw new Error('Subscription failed')
      toast.success(t('success'))
      setEmail('')
    } catch {
      toast.error(t('error'))
    } finally {
      setLoading(false)
    }
  }

  return { email, setEmail, loading, handleSubmit }
}
