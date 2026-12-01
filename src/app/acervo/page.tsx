import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import ExploradorAcervo from "@/components/ExploradorAcervo";
import { LogoutButton } from "@/app/logout-button";export default async function AcervoPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/");
  }

  const [{ data: cursos }, { data: disciplinas }, { data: materiais }] = await Promise.all([
    supabase.from("cursos").select("*").order("nome", { ascending: true }),
    supabase.from("disciplinas").select("*").order("nome", { ascending: true }),
    supabase.from("materiais").select("*").order("created_at", { ascending: false }),
  ]);

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Barra Superior */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-lg font-bold text-white shadow-sm">
              A
            </div>
            <span className="text-xl font-extrabold tracking-tight text-slate-900">
              Acervo<span className="text-indigo-600">Pro</span>
            </span>
          </div>

          <div className="flex items-center gap-4">
            <Link
              href="/dashboard"
              className="text-sm font-medium text-slate-600 hover:text-indigo-600"
            >
              Início
            </Link>
            <LogoutButton />
          </div>
        </div>
      </header>

      {/* Conteúdo Principal */}
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <ExploradorAcervo
          cursos={cursos || []}
          disciplinas={disciplinas || []}
          materiais={materiais || []}
        />
      </main>
    </div>
  );
}