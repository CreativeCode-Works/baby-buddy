import type { Metadata } from 'next'
import { Nunito, Fredoka } from 'next/font/google'
import './globals.css'
import { AuthProvider } from '@/lib/AuthContext'

const nunito = Nunito({
  subsets: ['latin'],
  weight: ['400', '600', '700'],
  variable: '--font-nunito',
  display: 'swap'
})

const fredoka = Fredoka({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-fredoka',
  display: 'swap'
})

export const metadata: Metadata = {
  title: 'Baby Buddy - Activity Tracker',
  description: 'Track your baby\'s feeding, sleep, and diaper changes',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className={`${nunito.variable} ${fredoka.variable}`}>
      <body className="font-[var(--font-nunito)]">
        <AuthProvider>
          {children}
        </AuthProvider>
      </body>
    </html>
  )
}
