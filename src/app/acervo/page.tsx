import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { Logo } from '@/components/logo'
import { LogoutButton } from '@/components/logout-button'

interface AcervoPageProps {
  searchParams: Promise<{ disciplina?: string; q?: string }>
}

export default async function AcervoPage({ searchParams }: AcervoPageProps) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const params = await searchParams
  const selectedSubject = params.disciplina || ''
  const query = (params.q || '').trim()

  const { data: subjects } = await supabase
    .from('subjects')
    .select('id, name, code')
    .order('name')

  let materialsQuery = supabase
    .from('materials')
    .select('id, title, description, material_type, year, professor, file_name, subjects(id, name, code)')
    .eq('status', 'published')
    .order('created_at', { ascending: false })

  if (selectedSubject) {
    materialsQuery = materialsQuery.eq('subject_id', selectedSubject)
  }

  if (query) {
    materialsQuery = materialsQuery.ilike('title', `%${query}%`)
  }

  const { data: materials } = await materialsQuery

  const typeLabels: Record<string, string> = {
    apostila: 'Apostila',
    prova: 'Prova Anterior',
    resumo: 'Resumo',
    lista: 'Lista de Exercícios',
    slides: 'Slides',
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-[#3F4E3C] text-white shadow-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <Logo href="/dashboard" light />
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="rounded-lg bg-white/15 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-white/25 transition-colors"
            >
              ← Início
            </Link>
            <LogoutButton />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Acervo Acadêmico</h1>
          <p className="text-sm text-slate-600">
            Escolha um material para visualizar o PDF e estudar com Resumo, Flashcards e Quiz por IA.
          </p>
        </div>

        {/* Filtros */}
        <form className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-3">
          <input
            type="text"
            name="q"
            defaultValue={query}
            placeholder="Buscar por título do material..."
            className="rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
          />

          <select
            name="disciplina"
            defaultValue={selectedSubject}
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
          >
            <option value="">Todas as disciplinas</option>
            {(subjects || []).map((s) => (
              <option key={s.id} value={s.id}>
                {s.code ? `[${s.code}] ${s.name}` : s.name}
              </option>
            ))}
          </select>

          <div className="flex gap-2">
            <button
              type="submit"
              className="flex-1 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1D4ED8]"
            >
              Filtrar
            </button>
            {(selectedSubject || query) && (
              <Link
                href="/acervo"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                Limpar
              </Link>
            )}
          </div>
        </form>

        {/* Lista de Materiais */}
        {!materials || materials.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
            <p className="text-base font-semibold text-slate-800">
              Nenhum material encontrado.
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Tente limpar os filtros ou publique novos PDFs no Painel Admin.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {materials.map((m) => {
              const subj = Array.isArray(m.subjects) ? m.subjects[0] : m.subjects
              return (
                <div
                  key={m.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:border-[#2563EB]/50 transition-colors"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-[#3F4E3C]/10 px-2.5 py-0.5 text-xs font-semibold text-[#3F4E3C]">
                        {typeLabels[m.material_type] || m.material_type}
                      </span>
                      {m.year && (
                        <span className="text-xs font-medium text-slate-400">{m.year}</span>
                      )}
                    </div>

                    <h2 className="mt-3 text-lg font-bold text-slate-900 line-clamp-2">
                      {m.title}
                    </h2>

                    <p className="mt-1 text-xs font-medium text-[#2563EB]">
                      {subj ? (subj.code ? `[${subj.code}] ${subj.name}` : subj.name) : 'Geral'}
                    </p>

                    {m.description && (
                      <p className="mt-2 text-xs text-slate-600 line-clamp-2">
                        {m.description}
                      </p>
                    )}
                  </div>

                  <div className="mt-5 pt-4 border-t border-slate-100">
                    <Link
                      href={`/acervo/${m.id}`}
                      className="flex w-full items-center justify-center rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1D4ED8]"
                    >
                      Abrir e Estudar com IA →
                    </Link>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </main>
    </div>
  )
}