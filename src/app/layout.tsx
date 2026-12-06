import type { Metadata, Viewport } from 'next'
import './globals.css'
import { Motion } from '@/components/motion'
import { Toaster } from '@/components/toast'
import { RegisterSW } from '@/components/pwa'

export const metadata: Metadata = {
  title: 'QuoteEase',
  description: 'Estimates, bills and material lists for Markanda Interiors',
  robots: { index: false, follow: false },
  manifest: '/manifest.webmanifest',
  icons: { icon: '/icon-192.png', apple: '/icon-192.png' },
}

export const viewport: Viewport = { themeColor: '#3f6159', width: 'device-width', initialScale: 1 }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <Motion>{children}</Motion>
        <Toaster />
        <RegisterSW />
      </body>
    </html>
  )
}
