"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";

interface Curso {
  id: string;
  name?: string;
  title?: string;
  nome?: string;
}

interface Disciplina {
  id: string;
  course_id?: string | null;
  curso_id?: string | null;
  name?: string;
  title?: string;
  nome?: string;
}

interface Vinculo {
  course_id: string;
  subject_id: string;
}

interface FeedbackItem {
  id: string;
  categoria: string;
  mensagem: string;
  created_at: string;
}

interface PerfilClientProps {
  email: string;
  nomeInicial: string;
  cursoSalvoId: string | null;
  disciplinaSalvaId: string | null;
  cursos: Curso[];
  disciplinas: Disciplina[];
  vinculos: Vinculo[];
  feedbacksAnteriores: FeedbackItem[];
}

export function PerfilClient({
  email,
  nomeInicial,
  cursoSalvoId,
  disciplinaSalvaId,
  cursos,
  disciplinas,
  vinculos,
  feedbacksAnteriores,
}: PerfilClientProps) {
  const router = useRouter();
  const [nome, setNome] = useState(nomeInicial);
  const [cursoId, setCursoId] = useState(cursoSalvoId || "");
  const [disciplinaId, setDisciplinaId] = useState(disciplinaSalvaId || "");
  const [salvandoPerfil, setSalvandoPerfil] = useState(false);
  const [msgPerfil, setMsgPerfil] = useState("");

  const [categoria, setCategoria] = useState("Sugestão");
  const [mensagemFeedback, setMensagemFeedback] = useState("");
  const [enviandoFeedback, setEnviandoFeedback] = useState(false);
  const [msgFeedback, setMsgFeedback] = useState("");

  const disciplinasFiltradas = cursoId
    ? disciplinas.filter(
        (d) =>
          d.course_id === cursoId ||
          d.curso_id === cursoId ||
          vinculos.some((v) => v.course_id === cursoId && v.subject_id === d.id)
      )
    : disciplinas;

  async function salvarPerfil(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSalvandoPerfil(true);
    setMsgPerfil("");

    const res = await fetch("/api/preferencias", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nome,
        saved_course_id: cursoId || null,
        saved_subject_id: disciplinaId || null,
      }),
    });

    setSalvandoPerfil(false);
    if (res.ok) {
      setMsgPerfil("Preferências e disciplina padrão salvas com sucesso!");
      router.refresh();
    } else {
      setMsgPerfil("Não foi possível salvar agora. Tente novamente.");
    }
  }

  async function enviarFeedback(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setEnviandoFeedback(true);
    setMsgFeedback("");

    const res = await fetch("/api/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ categoria, mensagem: mensagemFeedback }),
    });

    const data = await res.json();
    setEnviandoFeedback(false);

    if (res.ok) {
      setMensagemFeedback("");
      setMsgFeedback("Feedback enviado! Obrigado por ajudar a melhorar o AcervoPro.");
      router.refresh();
    } else {
      setMsgFeedback(data.error || "Erro ao enviar feedback.");
    }
  }

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      <div className="space-y-6 lg:col-span-7">
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex items-center gap-4 border-b border-slate-100 pb-6">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-600 text-2xl font-bold text-white">
              {nome.charAt(0).toUpperCase()}
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">{nome}</h1>
              <p className="text-sm text-slate-500">{email}</p>
            </div>
          </div>

          <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Cor e Conforto da Tela</h2>
                <p className="text-xs text-slate-600">
                  Escolha entre Branco, Luz Amarela (conforto ocular) ou Noturno.
                </p>
              </div>
              <ThemeSwitcher />
            </div>
          </div>

          <form onSubmit={salvarPerfil} className="mt-6 space-y-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700">Seu Nome</label>
              <input
                type="text"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                required
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-semibold text-slate-700">
                  Curso Salvo (Padrão)
                </label>
                <select
                  value={cursoId}
                  onChange={(e) => {
                    setCursoId(e.target.value);
                    setDisciplinaId("");
                  }}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500"
                >
                  <option value="">Nenhum curso fixado</option>
                  {cursos.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name || c.title || c.nome}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700">
                  Disciplina Salva (Abrir direto)
                </label>
                <select
                  value={disciplinaId}
                  onChange={(e) => setDisciplinaId(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500"
                >
                  <option value="">Nenhuma disciplina fixada</option>
                  {disciplinasFiltradas.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name || d.title || d.nome}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {msgPerfil && (
              <p className="rounded-xl bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-700">
                {msgPerfil}
              </p>
            )}

            <button
              type="submit"
              disabled={salvandoPerfil}
              className="rounded-xl bg-indigo-600 px-6 py-3 text-sm font-bold text-white transition hover:bg-indigo-700 disabled:opacity-60"
            >
              {salvandoPerfil ? "Salvando..." : "Salvar Alterações"}
            </button>
          </form>
        </section>
      </div>

      <div className="space-y-6 lg:col-span-5">
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <h2 className="text-xl font-bold text-slate-900">Enviar Feedback</h2>
          <p className="mt-1 text-sm text-slate-600">
            Sugira novos materiais, melhorias ou relate algum problema encontrado.
          </p>

          <form onSubmit={enviarFeedback} className="mt-5 space-y-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700">Tipo</label>
              <select
                value={categoria}
                onChange={(e) => setCategoria(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500"
              >
                <option value="Sugestão">Sugestão de melhoria</option>
                <option value="Pedido de Material">Pedido de apostila / disciplina</option>
                <option value="Problema Técnico">Relatar um erro</option>
                <option value="Elogio">Elogio</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700">Mensagem</label>
              <textarea
                rows={4}
                required
                value={mensagemFeedback}
                onChange={(e) => setMensagemFeedback(e.target.value)}
                placeholder="Conte o que você achou ou o que gostaria de ver no AcervoPro..."
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none focus:border-indigo-500"
              />
            </div>

            {msgFeedback && (
              <p className="rounded-xl bg-indigo-50 px-4 py-2.5 text-sm font-medium text-indigo-700">
                {msgFeedback}
              </p>
            )}

            <button
              type="submit"
              disabled={enviandoFeedback}
              className="w-full rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-indigo-700 disabled:opacity-60"
            >
              {enviandoFeedback ? "Enviando..." : "Enviar Feedback"}
            </button>
          </form>

          {feedbacksAnteriores.length > 0 && (
            <div className="mt-6 border-t border-slate-100 pt-5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Seus feedbacks enviados
              </h3>
              <div className="mt-3 space-y-2.5">
                {feedbacksAnteriores.map((fb) => (
                  <div
                    key={fb.id}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
                  >
                    <span className="font-bold text-indigo-600">{fb.categoria}</span>
                    <p className="mt-1 text-slate-700">{fb.mensagem}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}