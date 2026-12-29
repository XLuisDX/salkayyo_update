'use client'

import { useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { motion } from 'framer-motion'
import { Loader2, Mail, Lock, User, ArrowRight } from 'lucide-react'
import Image from 'next/image'
import { Link, useRouter } from '@/i18n/routing'
import { useAuth } from '@/context/AuthContext'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { toast } from 'sonner'
import { isExpectedAuthError } from '@/lib/utils'

function createRegisterSchema(tv: ReturnType<typeof useTranslations>) {
  return z.object({
    name: z.string().min(2, tv('minLength', { min: 2 })),
    email: z.string().email(tv('email')),
    password: z.string().min(6, tv('minLength', { min: 6 })),
    confirmPassword: z.string(),
    newsletterSubscribed: z.boolean(),
  }).refine((data) => data.password === data.confirmPassword, {
    message: tv('passwordMatch'),
    path: ['confirmPassword'],
  })
}

type RegisterFormValues = z.infer<ReturnType<typeof createRegisterSchema>>

export function RegisterForm() {
  const t = useTranslations('auth')
  const tv = useTranslations('validation')
  const locale = useLocale()
  const router = useRouter()
  const { register: registerUser } = useAuth()
  const [loading, setLoading] = useState(false)

  const form = useForm<RegisterFormValues>({
    resolver: zodResolver(createRegisterSchema(tv)),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      confirmPassword: '',
      newsletterSubscribed: false,
    },
  })

  const onSubmit = async (data: RegisterFormValues) => {
    setLoading(true)

    try {
      await registerUser({
        name: data.name,
        email: data.email,
        password: data.password,
        newsletterSubscribed: data.newsletterSubscribed,
        preferredLanguage: locale,
      })
      toast.success(t('registerSuccess'))
      router.push('/verify-email')
    } catch (error) {
      if (!isExpectedAuthError(error)) {
        console.error('Register error:', error)
      }
      const firebaseError = error as { code?: string; message?: string }
      if (firebaseError.code === 'auth/email-already-in-use') {
        toast.error(t('emailAlreadyInUse'))
      } else {
        toast.error(firebaseError.message || 'Registration failed')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-[calc(100vh-5rem)] flex items-center justify-center py-12 px-4">
      <div className="w-full max-w-[440px]">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="text-center mb-10"
        >
          <Link href="/" className="inline-block mb-8">
            <Image
              src="/logo.webp"
              unoptimized
              alt="Salkayyo"
              width={48}
              height={48}
              className="dark:hidden mx-auto"
            />
            <Image
              src="/logo.webp"
              unoptimized
              alt="Salkayyo"
              width={48}
              height={48}
              className="hidden dark:block mx-auto"
            />
          </Link>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight mb-3">
            {t("register")}
          </h1>
          <p className="text-muted-foreground text-lg">
            {t("createAccountSubtitle")}
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
        >
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-sm font-medium">
                      {t("name")}
                    </FormLabel>
                    <FormControl>
                      <div className="relative">
                        <User className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          placeholder="John Doe"
                          className="h-13 pl-12 pr-4 rounded-xl bg-muted/50 border-0 focus-visible:ring-accent"
                          {...field}
                        />
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-sm font-medium">
                      {t("email")}
                    </FormLabel>
                    <FormControl>
                      <div className="relative">
                        <Mail className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          type="email"
                          placeholder="you@example.com"
                          className="h-13 pl-12 pr-4 rounded-xl bg-muted/50 border-0 focus-visible:ring-accent"
                          {...field}
                        />
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-sm font-medium">
                        {t("password")}
                      </FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                          <Input
                            type="password"
                            placeholder="Password"
                            className="h-13 pl-12 pr-4 rounded-xl bg-muted/50 border-0 focus-visible:ring-accent"
                            {...field}
                          />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="confirmPassword"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-sm font-medium">
                        {t("confirmPassword")}
                      </FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                          <Input
                            type="password"
                            placeholder="Confirm"
                            className="h-13 pl-12 pr-4 rounded-xl bg-muted/50 border-0 focus-visible:ring-accent"
                            {...field}
                          />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="newsletterSubscribed"
                render={({ field }) => (
                  <FormItem className="flex items-center gap-2 space-y-0">
                    <FormControl>
                      <Checkbox
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                    <FormLabel className="text-sm font-normal text-muted-foreground cursor-pointer">
                      {t("newsletterOptIn")}
                    </FormLabel>
                  </FormItem>
                )}
              />

              <Button
                type="submit"
                className="w-full h-13 rounded-xl font-semibold bg-accent text-accent-foreground hover:bg-accent/90 btn-shine mt-2"
                disabled={loading}
              >
                {loading ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <>
                    {t("signUp")}
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </>
                )}
              </Button>
            </form>
          </Form>

          <div className="mt-8 pt-8 border-t border-border text-center">
            <p className="text-muted-foreground">
              {t("hasAccount")}{" "}
              <Link
                href="/login"
                className="text-accent font-medium hover:text-accent/80 transition-colors"
              >
                {t("signIn")}
              </Link>
            </p>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
