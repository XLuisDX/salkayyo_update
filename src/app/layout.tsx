import { ReactNode } from 'react'
import localFont from 'next/font/local'
import { ThemeProvider } from '@/context/ThemeContext'
import '@/app/globals.css'

// Self-hosted (Latin subset, variable weight) instead of next/font/google: the
// Google variant downloads the font files during `next build`, and when that
// download fails on the build machine Turbopack fails the whole build with
// "Can't resolve '@vercel/turbopack-next/internal/font/google/font'".
// Files from @fontsource-variable 5.2.8, licensed under the OFL (see fonts/).
const sora = localFont({
  src: './fonts/sora-latin-variable.woff2',
  variable: '--font-sora',
  display: 'swap',
  weight: '100 800',
})

const dmSans = localFont({
  src: './fonts/dm-sans-latin-variable.woff2',
  variable: '--font-dm-sans',
  display: 'swap',
  weight: '100 1000',
})

interface RootLayoutProps {
  children: ReactNode
}

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html suppressHydrationWarning data-scroll-behavior="smooth">
      <body className={`${sora.variable} ${dmSans.variable} font-sans antialiased`}>
        <ThemeProvider>
          {children}
        </ThemeProvider>
      </body>
    </html>
  )
}
