import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { Logo } from '@/components/logo'
import { LogoutButton } from '@/components/logout-button'
import { StudyWorkspace } from '@/components/study-workspace'

interface MaterialPageProps {
  params: Promise<{ id: string }>
}

export default async function MaterialStudyPage({ params }: MaterialPageProps) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { id } = await params

  const { data: material } = await supabase
    .from('materials')
    .select('id, title, description, file_path, file_name, year, professor, subjects(name, code)')
    .eq('id', id)
    .single()

  if (!material) {
    notFound()
  }

  const { data: signed } = await supabase.storage
    .from('materials')
    .createSignedUrl(material.file_path, 3600)

  const subj = Array.isArray(material.subjects) ? material.subjects[0] : material.subjects

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-[#3F4E3C] text-white shadow-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <Logo href="/dashboard" light />
          <div className="flex items-center gap-3">
            <Link
              href="/acervo"
              className="rounded-lg bg-white/15 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-white/25 transition-colors"
            >
              ← Voltar ao Acervo
            </Link>
            <LogoutButton />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 space-y-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#2563EB]">
            {subj ? (subj.code ? `[${subj.code}] ${subj.name}` : subj.name) : 'Material Acadêmico'}
            {material.year ? ` • ${material.year}` : ''}
            {material.professor ? ` • Prof. ${material.professor}` : ''}
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">{material.title}</h1>
          {material.description && (
            <p className="mt-2 text-sm text-slate-600">{material.description}</p>
          )}
        </div>

        <StudyWorkspace
          materialId={material.id}
          pdfUrl={signed?.signedUrl || null}
          fileName={material.file_name}
        />
      </main>
    </div>
  )
}