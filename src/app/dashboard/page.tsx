import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { Logo } from '@/components/logo'
import { LogoutButton } from '@/components/logout-button'

export default async function DashboardPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, role')
    .eq('id', user.id)
    .single()

  const isAdmin = profile?.role === 'admin'

  const [{ count: coursesCount }, { count: subjectsCount }, { count: materialsCount }] =
    await Promise.all([
      supabase.from('courses').select('*', { count: 'exact', head: true }),
      supabase.from('subjects').select('*', { count: 'exact', head: true }),
      supabase.from('materials').select('*', { count: 'exact', head: true }),
    ])

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-[#3F4E3C] text-white shadow-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <Logo href="/dashboard" light />
          <div className="flex items-center gap-3">
            <Link
              href="/acervo"
              className="rounded-lg bg-white/15 px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-white/25 transition-colors"
            >
              Acervo
            </Link>
            {isAdmin && (
              <Link
                href="/admin"
                className="rounded-lg bg-white/15 px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-white/25 transition-colors"
              >
                Painel Admin
              </Link>
            )}
            <span className="rounded-full bg-[#2563EB] px-3 py-1 text-xs font-semibold uppercase tracking-wide text-white">
              {isAdmin ? 'Admin' : 'Aluno'}
            </span>
            <LogoutButton />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-10 space-y-6">
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Olá, {profile?.full_name || user.email}!
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Acesse os PDFs do seu curso e gere resumos, flashcards e simulados com IA.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/acervo"
              className="inline-flex items-center justify-center rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#1D4ED8]"
            >
              Explorar Acervo →
            </Link>
            {isAdmin && (
              <Link
                href="/admin"
                className="inline-flex items-center justify-center rounded-lg border border-[#3F4E3C] px-5 py-2.5 text-sm font-semibold text-[#3F4E3C] hover:bg-[#3F4E3C] hover:text-white transition-colors"
              >
                Painel Admin
              </Link>
            )}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">Cursos disponíveis</p>
            <p className="mt-2 text-3xl font-bold text-[#3F4E3C]">{coursesCount ?? 0}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">Disciplinas</p>
            <p className="mt-2 text-3xl font-bold text-[#3F4E3C]">{subjectsCount ?? 0}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">Materiais em PDF</p>
            <p className="mt-2 text-3xl font-bold text-[#2563EB]">{materialsCount ?? 0}</p>
          </div>
        </div>
      </main>
    </div>
  )
}