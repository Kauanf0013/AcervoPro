import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Logo } from "@/components/logo";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";
import { LogoutButton } from "@/app/logout-button";

export default async function DashboardPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/");
  }

  const savedCourseId = user.user_metadata?.saved_course_id || null;
  const savedSubjectId = user.user_metadata?.saved_subject_id || null;

  const [
    { count: totalCursos },
    { count: totalDisciplinas },
    { count: totalMateriais },
    { data: cursoSalvo },
    { data: disciplinaSalva },
  ] = await Promise.all([
    supabase.from("courses").select("*", { count: "exact", head: true }),
    supabase.from("subjects").select("*", { count: "exact", head: true }),
    supabase.from("materials").select("*", { count: "exact", head: true }),
    savedCourseId
      ? supabase.from("courses").select("*").eq("id", savedCourseId).maybeSingle()
      : Promise.resolve({ data: null }),
    savedSubjectId
      ? supabase.from("subjects").select("*").eq("id", savedSubjectId).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  const isAdmin = profile?.role === "admin" || user.user_metadata?.role === "admin";
  const nomeUsuario =
    user.user_metadata?.nome ||
    user.user_metadata?.full_name ||
    user.email?.split("@")[0] ||
    "Estudante";

  const nomeCursoSalvo = cursoSalvo?.name || cursoSalvo?.title || cursoSalvo?.nome || null;
  const nomeDisciplinaSalva =
    disciplinaSalva?.name || disciplinaSalva?.title || disciplinaSalva?.nome || null;

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-indigo-50/40">
      <header className="border-b border-slate-200/80 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <Logo size="sm" />

          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <ThemeSwitcher />

            <Link
              href="/perfil"
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-indigo-300 hover:text-indigo-600 sm:text-sm"
            >
              Meu Perfil & Feedback
            </Link>

            {isAdmin && (
              <Link
                href="/admin"
                className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 sm:text-sm"
              >
                Painel Admin
              </Link>
            )}

            <LogoutButton />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
        {(nomeCursoSalvo || nomeDisciplinaSalva) && (
          <div className="mb-6 flex flex-col justify-between gap-4 rounded-2xl border border-indigo-200 bg-indigo-50/80 p-5 sm:flex-row sm:items-center">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-700">
                Sua seleção salva
              </span>
              <p className="mt-1 text-base font-bold text-slate-900">
                {nomeDisciplinaSalva ? `${nomeDisciplinaSalva} ` : ""}
                {nomeCursoSalvo ? `(${nomeCursoSalvo})` : ""}
              </p>
            </div>
            <Link
              href="/acervo"
              className="inline-flex shrink-0 items-center justify-center rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-indigo-700"
            >
              Continuar estudando →
            </Link>
          </div>
        )}

        <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xl shadow-slate-200/40 sm:p-10">
          <div className="flex flex-col items-start justify-between gap-6 border-b border-slate-100 pb-8 md:flex-row md:items-center">
            <div className="space-y-4">
              <Logo size="lg" />
              <p className="max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
                Olá, <strong className="font-semibold text-slate-900">{nomeUsuario}</strong>! O{" "}
                <strong className="font-semibold text-indigo-600">AcervoPro</strong> reúne apostilas
                universitárias organizadas por curso e disciplina, combinadas com Inteligência
                Artificial para gerar resumos, flashcards, simulados e tirar suas dúvidas em segundos.
              </p>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-center">
            <form action="/acervo" method="GET" className="flex gap-2 lg:col-span-7">
              <input
                type="text"
                name="busca"
                placeholder="Procurar curso (ex.: Medicina, Engenharia, Direito...)"
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-200"
              />
              <button
                type="submit"
                className="shrink-0 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
              >
                Procurar
              </button>
            </form>

            <div className="lg:col-span-5 lg:flex lg:justify-end">
              <Link
                href="/acervo"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-indigo-200 transition hover:bg-indigo-700 sm:text-base lg:w-auto"
              >
                Seguir para os Cursos
                <span aria-hidden="true">→</span>
              </Link>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-3 gap-3 rounded-2xl bg-slate-50 p-4 text-center sm:gap-6">
            <div>
              <p className="text-2xl font-extrabold text-indigo-600">{totalCursos ?? 0}</p>
              <p className="text-xs font-medium text-slate-600 sm:text-sm">Cursos disponíveis</p>
            </div>
            <div className="border-x border-slate-200">
              <p className="text-2xl font-extrabold text-indigo-600">{totalDisciplinas ?? 0}</p>
              <p className="text-xs font-medium text-slate-600 sm:text-sm">Disciplinas na grade</p>
            </div>
            <div>
              <p className="text-2xl font-extrabold text-indigo-600">{totalMateriais ?? 0}</p>
              <p className="text-xs font-medium text-slate-600 sm:text-sm">Materiais em PDF</p>
            </div>
          </div>
        </section>

        <section className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-100 text-sm font-bold text-indigo-700">
              1
            </span>
            <h2 className="mt-3 text-base font-bold text-slate-900">Escolha o Curso</h2>
            <p className="mt-1 text-sm text-slate-600">
              Clique em <strong>Seguir</strong> ou pesquise o curso que você deseja estudar.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-sm font-bold text-emerald-700">
              2
            </span>
            <h2 className="mt-3 text-base font-bold text-slate-900">Grade de Disciplinas</h2>
            <p className="mt-1 text-sm text-slate-600">
              Visualize todas as matérias daquele curso e salve sua disciplina favorita.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-violet-100 text-sm font-bold text-violet-700">
              3
            </span>
            <h2 className="mt-3 text-base font-bold text-slate-900">Acervo e Estudo com IA</h2>
            <p className="mt-1 text-sm text-slate-600">
              Acesse os PDFs da disciplina e estude com resumos, flashcards e simulados.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}