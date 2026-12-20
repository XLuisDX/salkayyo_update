'use client'

import { useEffect } from 'react'
import { useTranslations } from 'next-intl'
import { LogIn } from 'lucide-react'
import { Link, useRouter } from '@/i18n/routing'
import { useAuth } from '@/context/AuthContext'
import { CheckoutForm } from '@/components/checkout/CheckoutForm'
import { PageHeader } from '@/components/common/PageHeader'
import { Loading } from '@/components/common/Loading'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'

export default function CheckoutPage() {
  const t = useTranslations('checkout')
  const tAuth = useTranslations('auth')
  const router = useRouter()
  const { user, firebaseUser, loading: authLoading } = useAuth()

  const isVerified = user?.verified || firebaseUser?.emailVerified

  // Signed-in buyers must verify their email first. Nobody signed in: guest
  // checkout (see CheckoutForm), with the option to sign in instead.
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
      {!user && (
        <div className="mb-6 flex flex-col gap-3 rounded-xl border bg-muted/30 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-medium">{t('guestTitle')}</p>
            <p className="text-sm text-muted-foreground">{t('guestDescription')}</p>
          </div>
          <Link href="/login?redirect=/checkout">
            <Button variant="outline" className="w-full gap-2 sm:w-auto">
              <LogIn className="h-4 w-4" />
              {t('guestSignIn')}
            </Button>
          </Link>
        </div>
      )}
      <CheckoutForm />
    </div>
  )
}
