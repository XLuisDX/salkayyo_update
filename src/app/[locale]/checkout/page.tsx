'use client'

import { useEffect } from 'react'
import { useTranslations } from 'next-intl'
import { useRouter } from '@/i18n/routing'
import { useAuth } from '@/context/AuthContext'
import { CheckoutForm } from '@/components/checkout/CheckoutForm'
import { PageHeader } from '@/components/common/PageHeader'
import { Loading } from '@/components/common/Loading'
import { toast } from 'sonner'

export default function CheckoutPage() {
  const t = useTranslations('checkout')
  const tAuth = useTranslations('auth')
  const router = useRouter()
  const { user, firebaseUser, loading: authLoading } = useAuth()

  const isVerified = user?.verified || firebaseUser?.emailVerified

  // Signed-in buyers must verify their email first. Nobody signed in: guest
  // checkout, with the option to sign in instead (both in CheckoutForm).
  useEffect(() => {
    if (authLoading || !user || isVerified) return
    toast.error(tAuth('emailNotVerified'))
    router.push('/verify-email')
  }, [user, isVerified, authLoading, router, tAuth])

  if (authLoading || (user && !isVerified)) {
    return <Loading />
  }

  return (
    <div className="container py-8 max-w-3xl">
      <PageHeader title={t('title')} />
      <CheckoutForm />
    </div>
  )
}
