import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import ExploradorAcervo from "@/components/ExploradorAcervo";
import { Logo } from "@/components/logo";
import { LogoutButton } from "@/app/logout-button";

interface AcervoPageProps {
  searchParams: Promise<{ busca?: string }>;
}

export default async function AcervoPage({ searchParams }: AcervoPageProps) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/");
  }

  const params = await searchParams;
  const buscaInicial = typeof params?.busca === "string" ? params.busca : "";

  const [
    { data: cursos },
    { data: disciplinas },
    { data: vinculos },
    { data: materiais },
  ] = await Promise.all([
    supabase.from("courses").select("*"),
    supabase.from("subjects").select("*"),
    supabase.from("course_subjects").select("*"),
    supabase.from("materials").select("*"),
  ]);

  const cursosOrdenados = (cursos || []).sort((a, b) =>
    (a.name || a.title || a.nome || a.titulo || "").localeCompare(
      b.name || b.title || b.nome || b.titulo || ""
    )
  );

  const disciplinasOrdenadas = (disciplinas || []).sort((a, b) =>
    (a.name || a.title || a.nome || a.titulo || "").localeCompare(
      b.name || b.title || b.nome || b.titulo || ""
    )
  );

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/dashboard">
            <Logo size="sm" />
          </Link>

          <div className="flex items-center gap-4">
            <Link
              href="/dashboard"
              className="text-sm font-medium text-slate-600 hover:text-indigo-600"
            >
              ← Início
            </Link>
            <LogoutButton />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <ExploradorAcervo
          cursos={cursosOrdenados}
          disciplinas={disciplinasOrdenadas}
          vinculos={vinculos || []}
          materiais={materiais || []}
          buscaInicial={buscaInicial}
        />
      </main>
    </div>
  );
}