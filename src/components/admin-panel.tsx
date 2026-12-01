'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

interface Course {
  id: string
  name: string
  slug: string
  description: string | null
}

interface Subject {
  id: string
  name: string
  slug: string
  code: string | null
  description: string | null
}

interface CourseSubjectRow {
  course_id: string
  subject_id: string
  period: number | null
}

interface Material {
  id: string
  title: string
  material_type: string
  year: number | null
  professor: string | null
  file_name: string | null
  file_path: string | null
  external_url?: string | null
  subjects: { name: string } | null
}

interface AdminPanelProps {
  userId: string
  courses: Course[]
  subjects: Subject[]
  materials: Material[]
}

function slugify(text: string) {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '')
}

export function AdminPanel({ userId, courses, subjects, materials }: AdminPanelProps) {
  const router = useRouter()
  const [activeTab, setActiveTab] = useState<'materiais' | 'disciplinas' | 'cursos'>('disciplinas')
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  // Vínculos da Grade Curricular (course_subjects)
  const [courseSubjects, setCourseSubjects] = useState<CourseSubjectRow[]>([])
  const [filterCourseId, setFilterCourseId] = useState<string>(courses[0]?.id || 'all')

  // Estados: Cursos
  const [courseName, setCourseName] = useState('')
  const [courseDesc, setCourseDesc] = useState('')
  const [savingCourse, setSavingCourse] = useState(false)

  // Estados: Disciplinas na Grade
  const [subjectMode, setSubjectMode] = useState<'new' | 'link'>('new')
  const [existingSubjectId, setExistingSubjectId] = useState('')
  const [subjectName, setSubjectName] = useState('')
  const [subjectCode, setSubjectCode] = useState('')
  const [subjectCourseId, setSubjectCourseId] = useState(courses[0]?.id || '')
  const [subjectPeriod, setSubjectPeriod] = useState('1')
  const [subjectDesc, setSubjectDesc] = useState('')
  const [savingSubject, setSavingSubject] = useState(false)

  // Estados: Materiais (PDF ou Link)
  const [matSourceType, setMatSourceType] = useState<'pdf' | 'link'>('link')
  const [matSubjectId, setMatSubjectId] = useState('')
  const [matTitle, setMatTitle] = useState('')
  const [matType, setMatType] = useState('apostila')
  const [matYear, setMatYear] = useState(new Date().getFullYear().toString())
  const [matProfessor, setMatProfessor] = useState('')
  const [matDesc, setMatDesc] = useState('')
  const [matFile, setMatFile] = useState<File | null>(null)
  const [matLink, setMatLink] = useState('')
  const [uploadingMat, setUploadingMat] = useState(false)

  async function loadCourseSubjects() {
    const supabase = createClient()
    const { data } = await supabase
      .from('course_subjects')
      .select('course_id, subject_id, period')
    if (data) {
      setCourseSubjects(data)
    }
  }

  useEffect(() => {
    loadCourseSubjects()
  }, [])

  async function handleCreateCourse(e: React.FormEvent) {
    e.preventDefault()
    setSavingCourse(true)
    setFeedback(null)

    const supabase = createClient()
    const { error } = await supabase.from('courses').insert({
      name: courseName.trim(),
      slug: slugify(courseName),
      description: courseDesc.trim() || null,
    })

    setSavingCourse(false)

    if (error) {
      setFeedback({ type: 'err', text: `Erro ao criar curso: ${error.message}` })
      return
    }

    setCourseName('')
    setCourseDesc('')
    setFeedback({ type: 'ok', text: 'Curso cadastrado com sucesso!' })
    router.refresh()
  }

  async function handleSaveSubjectInGrade(e: React.FormEvent) {
    e.preventDefault()
    if (!subjectCourseId) {
      setFeedback({ type: 'err', text: 'Selecione o curso para encaixar a disciplina na grade.' })
      return
    }

    setSavingSubject(true)
    setFeedback(null)
    const supabase = createClient()
    const periodNum = subjectPeriod ? Number(subjectPeriod) : 1

    // Modo 1: Vincular disciplina já existente na grade de outro curso
    if (subjectMode === 'link') {
      if (!existingSubjectId) {
        setSavingSubject(false)
        setFeedback({ type: 'err', text: 'Selecione uma disciplina existente.' })
        return
      }

      const jaExiste = courseSubjects.some(
        (cs) => cs.course_id === subjectCourseId && cs.subject_id === existingSubjectId
      )
      if (jaExiste) {
        setSavingSubject(false)
        setFeedback({ type: 'err', text: 'Esta disciplina já está na grade deste curso.' })
        return
      }

      const { error: linkError } = await supabase.from('course_subjects').insert({
        course_id: subjectCourseId,
        subject_id: existingSubjectId,
        period: periodNum,
      })

      setSavingSubject(false)

      if (linkError) {
        setFeedback({ type: 'err', text: `Erro ao vincular disciplina: ${linkError.message}` })
        return
      }

      await loadCourseSubjects()
      setFilterCourseId(subjectCourseId)
      setExistingSubjectId('')
      setFeedback({ type: 'ok', text: 'Disciplina vinculada à grade do curso!' })
      router.refresh()
      return
    }

    // Modo 2: Criar nova disciplina e já inserir na grade do curso
    const slug = slugify(subjectName)
    let targetSubjectId = subjects.find((s) => s.slug === slug)?.id

    if (!targetSubjectId) {
      const { data: created, error } = await supabase
        .from('subjects')
        .insert({
          name: subjectName.trim(),
          slug,
          code: subjectCode.trim().toUpperCase() || null,
          description: subjectDesc.trim() || null,
        })
        .select('id')
        .single()

      if (error || !created) {
        setSavingSubject(false)
        setFeedback({ type: 'err', text: `Erro ao criar disciplina: ${error?.message}` })
        return
      }

      targetSubjectId = created.id
    }

    const jaVinculada = courseSubjects.some(
      (cs) => cs.course_id === subjectCourseId && cs.subject_id === targetSubjectId
    )

    if (!jaVinculada) {
      const { error: gradeError } = await supabase.from('course_subjects').insert({
        course_id: subjectCourseId,
        subject_id: targetSubjectId,
        period: periodNum,
      })

      if (gradeError) {
        setSavingSubject(false)
        setFeedback({ type: 'err', text: `Erro ao adicionar na grade: ${gradeError.message}` })
        return
      }
    }

    setSavingSubject(false)
    await loadCourseSubjects()
    setFilterCourseId(subjectCourseId)
    setSubjectName('')
    setSubjectCode('')
    setSubjectDesc('')
    setFeedback({ type: 'ok', text: 'Disciplina adicionada na grade do curso!' })
    router.refresh()
  }

  async function handleRemoveFromGrade(courseId: string, subjectId: string, subjectLabel: string) {
    const confirmed = window.confirm(
      `Remover "${subjectLabel}" da grade deste curso? (Os materiais da disciplina continuam salvos.)`
    )
    if (!confirmed) return

    const supabase = createClient()
    await supabase
      .from('course_subjects')
      .delete()
      .eq('course_id', courseId)
      .eq('subject_id', subjectId)

    await loadCourseSubjects()
    setFeedback({ type: 'ok', text: 'Disciplina removida da grade deste curso.' })
    router.refresh()
  }

  async function handleUploadMaterial(e: React.FormEvent) {
    e.preventDefault()
    if (!matSubjectId) {
      setFeedback({ type: 'err', text: 'Selecione uma disciplina.' })
      return
    }

    if (matSourceType === 'pdf' && !matFile) {
      setFeedback({ type: 'err', text: 'Selecione um arquivo PDF.' })
      return
    }

    if (matSourceType === 'link' && !matLink.trim()) {
      setFeedback({ type: 'err', text: 'Cole o link do material.' })
      return
    }

    setUploadingMat(true)
    setFeedback(null)

    const supabase = createClient()

    if (matSourceType === 'link') {
      const linkLimpo = matLink.trim()
      const { error: dbError } = await supabase.from('materials').insert({
        subject_id: matSubjectId,
        uploaded_by: userId,
        title: matTitle.trim(),
        description: matDesc.trim() || null,
        external_url: linkLimpo,
        file_path: '',
        file_name: linkLimpo,
        file_size: 0,
        mime_type: 'text/uri-list',
        material_type: matType,
        year: matYear ? Number(matYear) : null,
        professor: matProfessor.trim() || null,
        status: 'published',
      })

      setUploadingMat(false)

      if (dbError) {
        setFeedback({ type: 'err', text: `Erro ao salvar link: ${dbError.message}` })
        return
      }

      setMatTitle('')
      setMatProfessor('')
      setMatDesc('')
      setMatLink('')
      setFeedback({ type: 'ok', text: 'Link de material publicado no acervo!' })
      router.refresh()
      return
    }

    const file = matFile!
    const cleanFileName = file.name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9._-]+/g, '_')

    const storagePath = `${matSubjectId}/${Date.now()}-${cleanFileName}`

    const { error: uploadError } = await supabase.storage
      .from('materials')
      .upload(storagePath, file, {
        contentType: file.type || 'application/pdf',
        upsert: false,
      })

    if (uploadError) {
      setUploadingMat(false)
      setFeedback({ type: 'err', text: `Erro no upload do arquivo: ${uploadError.message}` })
      return
    }

    const { error: dbError } = await supabase.from('materials').insert({
      subject_id: matSubjectId,
      uploaded_by: userId,
      title: matTitle.trim(),
      description: matDesc.trim() || null,
      external_url: null,
      file_path: storagePath,
      file_name: file.name,
      file_size: file.size,
      mime_type: file.type || 'application/pdf',
      material_type: matType,
      year: matYear ? Number(matYear) : null,
      professor: matProfessor.trim() || null,
      status: 'published',
    })

    setUploadingMat(false)

    if (dbError) {
      setFeedback({ type: 'err', text: `Erro ao registrar material: ${dbError.message}` })
      return
    }

    setMatTitle('')
    setMatProfessor('')
    setMatDesc('')
    setMatFile(null)
    const fileInput = document.getElementById('pdf-file-input') as HTMLInputElement | null
    if (fileInput) fileInput.value = ''

    setFeedback({ type: 'ok', text: 'PDF enviado e publicado no acervo!' })
    router.refresh()
  }

  async function handleDeleteMaterial(material: Material) {
    const confirmed = window.confirm(`Deseja realmente apagar "${material.title}"?`)
    if (!confirmed) return

    const supabase = createClient()
    if (material.file_path && !material.file_path.startsWith('http')) {
      await supabase.storage.from('materials').remove([material.file_path])
    }
    await supabase.from('materials').delete().eq('id', material.id)

    setFeedback({ type: 'ok', text: 'Material removido.' })
    router.refresh()
  }

  // Monta a grade organizada por curso e período
  const coursesToShow =
    filterCourseId === 'all'
      ? courses
      : courses.filter((c) => c.id === filterCourseId)

  const subjectsAvulsas = subjects.filter(
    (s) => !courseSubjects.some((cs) => cs.subject_id === s.id)
  )

  return (
    <div className="space-y-6">
      {/* Navegação por abas */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => {
            setActiveTab('cursos')
            setFeedback(null)
          }}
          className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
            activeTab === 'cursos'
              ? 'bg-[#3F4E3C] text-white'
              : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
          }`}
        >
          1. Cursos ({courses.length})
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('disciplinas')
            setFeedback(null)
          }}
          className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
            activeTab === 'disciplinas'
              ? 'bg-[#3F4E3C] text-white'
              : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
          }`}
        >
          2. Grade Curricular ({subjects.length})
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('materiais')
            setFeedback(null)
          }}
          className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
            activeTab === 'materiais'
              ? 'bg-[#2563EB] text-white'
              : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
          }`}
        >
          3. Adicionar Material ({materials.length})
        </button>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border p-4 text-sm font-medium ${
            feedback.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* ABA 1: CURSOS */}
      {activeTab === 'cursos' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <form
            onSubmit={handleCreateCourse}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <h2 className="text-lg font-bold text-slate-900">Novo Curso</h2>
            <div>
              <label className="block text-sm font-medium text-slate-700">Nome do curso *</label>
              <input
                type="text"
                required
                value={courseName}
                onChange={(e) => setCourseName(e.target.value)}
                placeholder="Ex.: Medicina"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">Descrição</label>
              <textarea
                rows={4}
                value={courseDesc}
                onChange={(e) => setCourseDesc(e.target.value)}
                placeholder="Descrição completa do curso"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={savingCourse}
              className="rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50"
            >
              {savingCourse ? 'Salvando...' : 'Salvar Curso'}
            </button>
          </form>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-slate-900">Cursos Cadastrados</h2>
            {courses.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">Nenhum curso cadastrado ainda.</p>
            ) : (
              <ul className="mt-4 divide-y divide-slate-100">
                {courses.map((c) => {
                  const qtdDisciplinas = courseSubjects.filter((cs) => cs.course_id === c.id).length
                  return (
                    <li key={c.id} className="py-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-semibold text-slate-900">{c.name}</p>
                        <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                          {qtdDisciplinas} {qtdDisciplinas === 1 ? 'disciplina' : 'disciplinas'}
                        </span>
                      </div>
                      {c.description && <p className="mt-1 text-xs text-slate-500">{c.description}</p>}
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* ABA 2: GRADE CURRICULAR POR CURSO */}
      {activeTab === 'disciplinas' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <form
            onSubmit={handleSaveSubjectInGrade}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <h2 className="text-lg font-bold text-slate-900">Adicionar Disciplina na Grade</h2>

            {/* Alternar entre criar nova ou vincular disciplina já existente */}
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setSubjectMode('new')}
                className={`rounded-lg py-2 text-xs font-bold transition ${
                  subjectMode === 'new'
                    ? 'bg-white text-[#2563EB] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Criar Nova Disciplina
              </button>
              <button
                type="button"
                onClick={() => setSubjectMode('link')}
                className={`rounded-lg py-2 text-xs font-bold transition ${
                  subjectMode === 'link'
                    ? 'bg-white text-[#2563EB] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Vincular Já Cadastrada
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-slate-700">
                  Curso da Grade *
                </label>
                <select
                  required
                  value={subjectCourseId}
                  onChange={(e) => setSubjectCourseId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                >
                  <option value="">Selecione o curso...</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700">Período *</label>
                <input
                  type="number"
                  required
                  min={1}
                  max={12}
                  value={subjectPeriod}
                  onChange={(e) => setSubjectPeriod(e.target.value)}
                  placeholder="Ex.: 1"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                />
              </div>
            </div>

            {subjectMode === 'link' ? (
              <div>
                <label className="block text-sm font-medium text-slate-700">
                  Disciplina existente *
                </label>
                <select
                  required
                  value={existingSubjectId}
                  onChange={(e) => setExistingSubjectId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                >
                  <option value="">Escolha a disciplina...</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code ? `[${s.code}] ${s.name}` : s.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="block text-sm font-medium text-slate-700">
                      Nome da disciplina *
                    </label>
                    <input
                      type="text"
                      required
                      value={subjectName}
                      onChange={(e) => setSubjectName(e.target.value)}
                      placeholder="Ex.: Anatomia Humana"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700">Código</label>
                    <input
                      type="text"
                      value={subjectCode}
                      onChange={(e) => setSubjectCode(e.target.value)}
                      placeholder="Ex.: ANA101"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm uppercase focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700">
                    Ementa / Descrição
                  </label>
                  <textarea
                    rows={3}
                    value={subjectDesc}
                    onChange={(e) => setSubjectDesc(e.target.value)}
                    placeholder="Descrição da disciplina"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                  />
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={savingSubject || courses.length === 0}
              className="rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50"
            >
              {savingSubject ? 'Salvando...' : 'Encaixar na Grade do Curso'}
            </button>
          </form>

          {/* Visualização da Grade por Curso */}
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-slate-900">Grade por Curso</h2>
              <select
                value={filterCourseId}
                onChange={(e) => setFilterCourseId(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-[#2563EB] focus:outline-none"
              >
                <option value="all">Todos os cursos</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {subjectsAvulsas.length > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                Existem <strong>{subjectsAvulsas.length}</strong> disciplina(s) ainda sem curso vinculado. Use a opção <strong>Vincular Já Cadastrada</strong> ao lado para encaixá-las.
              </div>
            )}

            <div className="max-h-[540px] space-y-5 overflow-y-auto pr-1">
              {coursesToShow.map((course) => {
                const linksDoCurso = courseSubjects
                  .filter((cs) => cs.course_id === course.id)
                  .sort((a, b) => (a.period ?? 99) - (b.period ?? 99))

                return (
                  <div key={course.id} className="rounded-xl border border-slate-200 p-4">
                    <h3 className="font-bold text-slate-900">{course.name}</h3>

                    {linksDoCurso.length === 0 ? (
                      <p className="mt-2 text-xs text-slate-500">
                        Nenhuma disciplina na grade deste curso ainda.
                      </p>
                    ) : (
                      <ul className="mt-3 divide-y divide-slate-100">
                        {linksDoCurso.map((link) => {
                          const subj = subjects.find((s) => s.id === link.subject_id)
                          if (!subj) return null

                          return (
                            <li
                              key={`${course.id}-${subj.id}`}
                              className="flex items-center justify-between gap-2 py-2"
                            >
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="rounded bg-indigo-50 px-2 py-0.5 text-[11px] font-bold text-indigo-700">
                                    {link.period ? `${link.period}º Período` : 'Geral'}
                                  </span>
                                  <span className="text-sm font-semibold text-slate-900">
                                    {subj.name}
                                  </span>
                                  {subj.code && (
                                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-600">
                                      {subj.code}
                                    </span>
                                  )}
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() =>
                                  handleRemoveFromGrade(course.id, subj.id, subj.name)
                                }
                                className="shrink-0 rounded-lg border border-red-200 px-2 py-1 text-[11px] font-medium text-red-600 hover:bg-red-50"
                              >
                                Remover
                              </button>
                            </li>
                          )
                        })}
                      </ul>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {/* ABA 3: ADICIONAR MATERIAL */}
      {activeTab === 'materiais' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <form
            onSubmit={handleUploadMaterial}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <h2 className="text-lg font-bold text-slate-900">Novo Material de Estudo</h2>

            {subjects.length === 0 && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                Cadastre pelo menos uma disciplina na aba <strong>2. Grade Curricular</strong> antes de adicionar um material.
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setMatSourceType('link')}
                className={`rounded-lg py-2 text-xs font-bold transition ${
                  matSourceType === 'link'
                    ? 'bg-white text-[#2563EB] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Colar Link (Drive, YouTube, PDF)
              </button>
              <button
                type="button"
                onClick={() => setMatSourceType('pdf')}
                className={`rounded-lg py-2 text-xs font-bold transition ${
                  matSourceType === 'pdf'
                    ? 'bg-white text-[#2563EB] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Enviar Arquivo PDF
              </button>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">Disciplina *</label>
              <select
                required
                value={matSubjectId}
                onChange={(e) => setMatSubjectId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
              >
                <option value="">Selecione a disciplina...</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code ? `[${s.code}] ${s.name}` : s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Título do material *
              </label>
              <input
                type="text"
                required
                value={matTitle}
                onChange={(e) => setMatTitle(e.target.value)}
                placeholder="Ex.: Apostila Completa - Anatomia Humana"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-sm font-medium text-slate-700">Tipo</label>
                <select
                  value={matType}
                  onChange={(e) => setMatType(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                >
                  <option value="apostila">Apostila</option>
                  <option value="prova">Prova Anterior</option>
                  <option value="resumo">Resumo</option>
                  <option value="lista">Lista de Exercícios</option>
                  <option value="slides">Slides</option>
                  <option value="video">Videoaula / Link</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700">Ano</label>
                <input
                  type="number"
                  value={matYear}
                  onChange={(e) => setMatYear(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700">Professor(a)</label>
                <input
                  type="text"
                  value={matProfessor}
                  onChange={(e) => setMatProfessor(e.target.value)}
                  placeholder="Opcional"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                />
              </div>
            </div>

            {matSourceType === 'link' ? (
              <div>
                <label className="block text-sm font-medium text-slate-700">
                  Link do Material (Google Drive, YouTube ou PDF direto) *
                </label>
                <input
                  type="url"
                  required
                  value={matLink}
                  onChange={(e) => setMatLink(e.target.value)}
                  placeholder="https://drive.google.com/file/d/..."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                />
              </div>
            ) : (
              <div>
                <label className="block text-sm font-medium text-slate-700">Arquivo PDF *</label>
                <input
                  id="pdf-file-input"
                  type="file"
                  accept="application/pdf"
                  required
                  onChange={(e) => setMatFile(e.target.files?.[0] || null)}
                  className="mt-1 block w-full text-sm text-slate-600 file:mr-4 file:rounded-lg file:border-0 file:bg-[#3F4E3C] file:px-4 file:py-2 file:text-sm file:font-semibold file:text-white hover:file:bg-[#2F3B2D]"
                />
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-slate-700">Observações</label>
              <textarea
                rows={2}
                value={matDesc}
                onChange={(e) => setMatDesc(e.target.value)}
                placeholder="Detalhes sobre o conteúdo do material (opcional)"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={uploadingMat || subjects.length === 0}
              className="w-full rounded-lg bg-[#2563EB] py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#1D4ED8] disabled:opacity-50"
            >
              {uploadingMat ? 'Publicando...' : 'Publicar Material'}
            </button>
          </form>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-slate-900">Materiais Publicados</h2>
            {materials.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">Nenhum material cadastrado ainda.</p>
            ) : (
              <ul className="mt-4 divide-y divide-slate-100">
                {materials.map((m) => {
                  const linkExterno =
                    m.external_url || (m.file_name?.startsWith('http') ? m.file_name : null)

                  return (
                    <li key={m.id} className="flex items-start justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900">{m.title}</p>
                        <p className="text-xs text-slate-500">
                          {m.subjects?.name} • {m.material_type} {m.year ? `(${m.year})` : ''}
                        </p>
                        {linkExterno ? (
                          <a
                            href={linkExterno}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-0.5 block truncate text-xs text-[#2563EB] hover:underline"
                          >
                            Link: {linkExterno}
                          </a>
                        ) : (
                          <p className="mt-0.5 truncate text-xs text-slate-400">{m.file_name}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteMaterial(m)}
                        className="shrink-0 rounded-lg border border-red-200 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                      >
                        Apagar
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  )
}