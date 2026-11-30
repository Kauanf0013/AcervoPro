import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { Logo } from '@/components/logo'
import { LogoutButton } from '@/components/logout-button'
import { AdminPanel } from '@/components/admin-panel'

export default async function AdminPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  if (profile?.role !== 'admin') {
    redirect('/dashboard')
  }

  const [{ data: courses }, { data: subjects }, { data: materials }] = await Promise.all([
    supabase.from('courses').select('id, name, slug, description').order('name'),
    supabase.from('subjects').select('id, name, slug, code, description').order('name'),
    supabase
      .from('materials')
      .select('id, title, material_type, year, professor, file_name, file_path, subjects(name)')
      .order('created_at', { ascending: false }),
  ])

  const formattedMaterials = (materials || []).map((m) => ({
    ...m,
    subjects: Array.isArray(m.subjects) ? m.subjects[0] ?? null : m.subjects,
  }))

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
              ← Voltar ao Início
            </Link>
            <LogoutButton />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-slate-900">Painel Administrativo</h1>
          <p className="text-sm text-slate-600">
            Cadastre cursos, vincule disciplinas e publique os PDFs no acervo.
          </p>
        </div>

        <AdminPanel
          userId={user.id}
          courses={courses || []}
          subjects={subjects || []}
          materials={formattedMaterials}
        />
      </main>
    </div>
  )
}