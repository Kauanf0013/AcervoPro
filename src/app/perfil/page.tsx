import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Logo } from "@/components/logo";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";
import { LogoutButton } from "@/app/logout-button";
import { PerfilClient } from "@/components/PerfilClient";

export default async function PerfilPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/");
  }

  const [{ data: cursos }, { data: disciplinas }, { data: vinculos }, { data: feedbacks }] =
    await Promise.all([
      supabase.from("courses").select("*"),
      supabase.from("subjects").select("*"),
      supabase.from("course_subjects").select("*"),
      supabase
        .from("feedbacks")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(5),
    ]);

  const nomeUsuario =
    user.user_metadata?.nome ||
    user.user_metadata?.full_name ||
    user.email?.split("@")[0] ||
    "Estudante";

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <Link href="/dashboard">
            <Logo size="sm" />
          </Link>

          <div className="flex flex-wrap items-center gap-3">
            <ThemeSwitcher />
            <Link
              href="/dashboard"
              className="text-sm font-medium text-slate-600 hover:text-indigo-600"
            >
              Início
            </Link>
            <Link
              href="/acervo"
              className="text-sm font-medium text-slate-600 hover:text-indigo-600"
            >
              Cursos
            </Link>
            <LogoutButton />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <PerfilClient
          email={user.email || ""}
          nomeInicial={nomeUsuario}
          cursoSalvoId={user.user_metadata?.saved_course_id || null}
          disciplinaSalvaId={user.user_metadata?.saved_subject_id || null}
          cursos={cursos || []}
          disciplinas={disciplinas || []}
          vinculos={vinculos || []}
          feedbacksAnteriores={feedbacks || []}
        />
      </main>
    </div>
  );
}