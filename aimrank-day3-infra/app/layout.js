import { Inter, JetBrains_Mono } from 'next/font/google'
import './global.css'
import { AuthProvider } from '@/components/AuthProvider'

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
})

const jetbrains = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
})

export const metadata = {
  title: 'AIMRANK — Is Your Aim Elite?',
  description: '30 seconds. One test. Find out where your aim ranks against 100,000+ players worldwide.',
  openGraph: {
    title: 'AIMRANK — Is Your Aim Elite?',
    description: 'Test your aim. Get your global percentile. Flex it.',
  },
}

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrains.variable} dark`}>
      <body className="font-sans antialiased bg-[#0a0a0f] text-white overflow-x-hidden">
        <AuthProvider>
          <div className="noise-overlay" aria-hidden="true" />
          {children}
        </AuthProvider>
      </body>
    </html>
  )
}