import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { StudyWorkspace } from "@/components/study-workspace";
import { Logo } from "@/components/logo";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";
import { LogoutButton } from "@/app/logout-button";

interface MaterialPageProps {
  params: Promise<{ id: string }>;
}

function prepararUrlVisualizacao(urlBruta: string): string {
  const url = urlBruta.trim();

  // Converte link normal do Google Drive (/view) para o leitor embutido (/preview)
  const matchDrive =
    url.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/) ||
    url.match(/drive\.google\.com\/(?:open|uc)\?.*?id=([a-zA-Z0-9_-]+)/);

  if (matchDrive) {
    return `https://drive.google.com/file/d/${matchDrive[1]}/preview`;
  }

  // Converte link normal do YouTube (/watch ou youtu.be) para o player embutido (/embed)
  const matchYoutube = url.match(
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/
  );

  if (matchYoutube) {
    return `https://www.youtube.com/embed/${matchYoutube[1]}`;
  }

  return url;
}

export default async function MaterialPage({ params }: MaterialPageProps) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/");
  }

  const { id } = await params;

  const { data: material, error } = await supabase
    .from("materials")
    .select("*, subjects(name)")
    .eq("id", id)
    .single();

  if (error || !material) {
    redirect("/acervo");
  }

  // Define o link final que vai abrir na tela de estudo (Link Externo ou PDF do Storage)
  let pdfUrl: string | null = null;
  const linkExterno =
    material.external_url ||
    (typeof material.file_name === "string" && material.file_name.startsWith("http")
      ? material.file_name
      : null);

  if (linkExterno) {
    pdfUrl = prepararUrlVisualizacao(linkExterno);
  } else if (material.file_path) {
    const { data } = await supabase.storage
      .from("materials")
      .createSignedUrl(material.file_path, 3600);
    pdfUrl = data?.signedUrl || null;
  }

  const nomeDisciplina = Array.isArray(material.subjects)
    ? material.subjects[0]?.name
    : material.subjects?.name;

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <Link href="/dashboard">
            <Logo size="sm" />
          </Link>

          <div className="flex flex-wrap items-center gap-3">
            <ThemeSwitcher />
            <Link
              href="/acervo"
              className="text-sm font-medium text-slate-600 hover:text-indigo-600"
            >
              ← Voltar ao Acervo
            </Link>
            <LogoutButton />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-indigo-600">
            {nomeDisciplina && (
              <span className="rounded-lg bg-indigo-50 px-2.5 py-1">{nomeDisciplina}</span>
            )}
            {material.material_type && (
              <span className="rounded-lg bg-slate-100 px-2.5 py-1 uppercase text-slate-600">
                {material.material_type}
              </span>
            )}
            {material.year && (
              <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-slate-600">
                {material.year}
              </span>
            )}
          </div>

          <h1 className="mt-2 text-2xl font-bold text-slate-900">{material.title}</h1>
          {material.professor && (
            <p className="mt-1 text-sm text-slate-600">Professor(a): {material.professor}</p>
          )}
          {material.description && (
            <p className="mt-2 text-sm text-slate-600">{material.description}</p>
          )}
        </div>

        <StudyWorkspace
          materialId={material.id}
          pdfUrl={pdfUrl}
          fileName={material.file_name || material.title}
        />
      </main>
    </div>
  );
}