import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'AcervoPro — Plataforma de Estudos',
  description: 'Acervo acadêmico organizado com resumos, flashcards e simulados gerados por IA.',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="pt-BR">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        {children}
      </body>
    </html>
  )
}