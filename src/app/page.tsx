import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { Logo } from '@/components/logo'

export default async function HomePage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (user) {
    redirect('/dashboard')
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <Logo />
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-lg px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Entrar
            </Link>
            <Link
              href="/cadastro"
              className="rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#1D4ED8]"
            >
              Criar conta
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center px-4 py-16 text-center">
        <span className="mb-4 inline-flex items-center rounded-full bg-[#3F4E3C]/10 px-3.5 py-1 text-xs font-semibold text-[#3F4E3C]">
          Acervo Acadêmico + Inteligência Artificial
        </span>
        <h1 className="max-w-2xl text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
          Todos os materiais do seu curso organizados em um só lugar.
        </h1>
        <p className="mt-4 max-w-xl text-base text-slate-600 sm:text-lg">
          Acesse apostilas, provas anteriores e gere resumos, flashcards e simulados automaticamente a partir dos PDFs.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <Link
            href="/cadastro"
            className="rounded-lg bg-[#2563EB] px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#1D4ED8]"
          >
            Começar gratuitamente
          </Link>
          <Link
            href="/login"
            className="rounded-lg border border-[#3F4E3C] px-6 py-3 text-sm font-semibold text-[#3F4E3C] hover:bg-[#3F4E3C] hover:text-white transition-colors"
          >
            Já tenho conta
          </Link>
        </div>
      </main>
    </div>
  )
}
