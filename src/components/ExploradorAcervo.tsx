"use client";

import { useState, useMemo } from "react";
import Link from "next/link";

interface Curso {
  id: string;
  nome?: string;
  titulo?: string;
  codigo?: string | null;
  descricao?: string | null;
}

interface Disciplina {
  id: string;
  curso_id: string;
  nome?: string;
  titulo?: string;
  codigo?: string | null;
  descricao?: string | null;
}

interface Material {
  id: string;
  disciplina_id: string;
  titulo?: string;
  nome?: string;
  descricao?: string | null;
}

interface ExploradorAcervoProps {
  cursos: Curso[];
  disciplinas: Disciplina[];
  materiais: Material[];
}

export default function ExploradorAcervo({
  cursos,
  disciplinas,
  materiais,
}: ExploradorAcervoProps) {
  const [cursoSelecionadoId, setCursoSelecionadoId] = useState<string | null>(null);
  const [disciplinaSelecionadaId, setDisciplinaSelecionadaId] = useState<string | null>(null);
  const [busca, setBusca] = useState("");

  const cursoAtual = useMemo(
    () => cursos.find((c) => c.id === cursoSelecionadoId) || null,
    [cursos, cursoSelecionadoId]
  );

  const disciplinaAtual = useMemo(
    () => disciplinas.find((d) => d.id === disciplinaSelecionadaId) || null,
    [disciplinas, disciplinaSelecionadaId]
  );

  // Disciplinas filtradas pelo curso escolhido
  const disciplinasDoCurso = useMemo(() => {
    if (!cursoSelecionadoId) return [];
    return disciplinas.filter(
      (d) =>
        d.curso_id === cursoSelecionadoId &&
        (d.nome || d.titulo || "").toLowerCase().includes(busca.toLowerCase())
    );
  }, [disciplinas, cursoSelecionadoId, busca]);

  // Materiais filtrados pela disciplina escolhida
  const materiaisDaDisciplina = useMemo(() => {
    if (!disciplinaSelecionadaId) return [];
    return materiais.filter(
      (m) =>
        m.disciplina_id === disciplinaSelecionadaId &&
        (m.titulo || m.nome || "").toLowerCase().includes(busca.toLowerCase())
    );
  }, [materiais, disciplinaSelecionadaId, busca]);

  // Cursos filtrados pela busca
  const cursosFiltrados = useMemo(() => {
    return cursos.filter((c) =>
      (c.nome || c.titulo || "").toLowerCase().includes(busca.toLowerCase())
    );
  }, [cursos, busca]);

  function selecionarCurso(id: string) {
    setCursoSelecionadoId(id);
    setDisciplinaSelecionadaId(null);
    setBusca("");
  }

  function selecionarDisciplina(id: string) {
    setDisciplinaSelecionadaId(id);
    setBusca("");
  }

  function voltarParaCursos() {
    setCursoSelecionadoId(null);
    setDisciplinaSelecionadaId(null);
    setBusca("");
  }

  function voltarParaDisciplinas() {
    setDisciplinaSelecionadaId(null);
    setBusca("");
  }

  return (
    <div className="space-y-6">
      {/* Barra de Progresso / Caminho (Breadcrumb) */}
      <nav className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm shadow-sm">
        <button
          onClick={voltarParaCursos}
          className={`font-medium transition ${
            !cursoAtual
              ? "text-indigo-600 font-semibold"
              : "text-slate-600 hover:text-indigo-600"
          }`}
        >
          1. Cursos
        </button>

        {cursoAtual && (
          <>
            <span className="text-slate-400">/</span>
            <button
              onClick={voltarParaDisciplinas}
              className={`font-medium transition ${
                !disciplinaAtual
                  ? "text-indigo-600 font-semibold"
                  : "text-slate-600 hover:text-indigo-600"
              }`}
            >
              2. {cursoAtual.nome || cursoAtual.titulo}
            </button>
          </>
        )}

        {disciplinaAtual && (
          <>
            <span className="text-slate-400">/</span>
            <span className="font-semibold text-indigo-600">
              3. {disciplinaAtual.nome || disciplinaAtual.titulo}
            </span>
          </>
        )}
      </nav>

      {/* Cabeçalho da Etapa Atual + Campo de Busca */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            {!cursoAtual && "Escolha o seu Curso"}
            {cursoAtual && !disciplinaAtual && `Disciplinas — ${cursoAtual.nome || cursoAtual.titulo}`}
            {disciplinaAtual && `Materiais — ${disciplinaAtual.nome || disciplinaAtual.titulo}`}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {!cursoAtual && "Selecione o curso desejado para visualizar as disciplinas disponíveis."}
            {cursoAtual && !disciplinaAtual && "Escolha uma disciplina para acessar as apostilas e ferramentas de IA."}
            {disciplinaAtual && "Abra um material para ler o PDF e gerar Resumos, Flashcards e Simulados."}
          </p>
        </div>

        <input
          type="text"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder={
            !cursoAtual
              ? "Buscar curso..."
              : !disciplinaAtual
              ? "Buscar disciplina..."
              : "Buscar material..."
          }
          className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 shadow-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 sm:w-72"
        />
      </div>

      {/* ETAPA 1: LISTA DE CURSOS */}
      {!cursoAtual && (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {cursosFiltrados.length === 0 ? (
            <p className="col-span-full rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-500">
              Nenhum curso encontrado.
            </p>
          ) : (
            cursosFiltrados.map((curso) => {
              const qtdDisciplinas = disciplinas.filter((d) => d.curso_id === curso.id).length;
              return (
                <button
                  key={curso.id}
                  onClick={() => selecionarCurso(curso.id)}
                  className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-400 hover:shadow-md"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
                        {curso.codigo || "Curso"}
                      </span>
                      <span className="text-xs font-medium text-slate-500">
                        {qtdDisciplinas} {qtdDisciplinas === 1 ? "disciplina" : "disciplinas"}
                      </span>
                    </div>
                    <h2 className="mt-4 text-lg font-bold text-slate-900 group-hover:text-indigo-600">
                      {curso.nome || curso.titulo}
                    </h2>
                    {curso.descricao && (
                      <p className="mt-2 line-clamp-2 text-sm text-slate-600">
                        {curso.descricao}
                      </p>
                    )}
                  </div>

                  <div className="mt-6 flex items-center text-sm font-semibold text-indigo-600">
                    Ver disciplinas →
                  </div>
                </button>
              );
            })
          )}
        </div>
      )}

      {/* ETAPA 2: LISTA DE DISCIPLINAS DO CURSO */}
      {cursoAtual && !disciplinaAtual && (
        <div className="space-y-4">
          <button
            onClick={voltarParaCursos}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-indigo-600"
          >
            ← Voltar para todos os cursos
          </button>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {disciplinasDoCurso.length === 0 ? (
              <p className="col-span-full rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-500">
                Nenhuma disciplina cadastrada neste curso ainda.
              </p>
            ) : (
              disciplinasDoCurso.map((disc) => {
                const qtdMateriais = materiais.filter((m) => m.disciplina_id === disc.id).length;
                return (
                  <button
                    key={disc.id}
                    onClick={() => selecionarDisciplina(disc.id)}
                    className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-400 hover:shadow-md"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="inline-flex rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                          {disc.codigo || "Disciplina"}
                        </span>
                        <span className="text-xs font-medium text-slate-500">
                          {qtdMateriais} {qtdMateriais === 1 ? "material" : "materiais"}
                        </span>
                      </div>
                      <h2 className="mt-4 text-lg font-bold text-slate-900 group-hover:text-indigo-600">
                        {disc.nome || disc.titulo}
                      </h2>
                      {disc.descricao && (
                        <p className="mt-2 line-clamp-2 text-sm text-slate-600">
                          {disc.descricao}
                        </p>
                      )}
                    </div>

                    <div className="mt-6 flex items-center text-sm font-semibold text-indigo-600">
                      Acessar materiais →
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ETAPA 3: MATERIAIS DA DISCIPLINA */}
      {cursoAtual && disciplinaAtual && (
        <div className="space-y-4">
          <button
            onClick={voltarParaDisciplinas}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-indigo-600"
          >
            ← Voltar para disciplinas de {cursoAtual.nome || cursoAtual.titulo}
          </button>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {materiaisDaDisciplina.length === 0 ? (
              <p className="col-span-full rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-500">
                Nenhum material disponível nesta disciplina ainda.
              </p>
            ) : (
              materiaisDaDisciplina.map((mat) => (
                <div
                  key={mat.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:shadow-md"
                >
                  <div>
                    <span className="inline-flex rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                      PDF + Estudo com IA
                    </span>
                    <h3 className="mt-4 text-lg font-bold text-slate-900">
                      {mat.titulo || mat.nome}
                    </h3>
                    {mat.descricao && (
                      <p className="mt-2 text-sm text-slate-600">{mat.descricao}</p>
                    )}
                  </div>

                  {/* ATENÇÃO: Se a sua rota da sala de estudo for /estudar/[id], troque /acervo/ por /estudar/ na linha abaixo */}
                  <Link
                    href={`/acervo/${mat.id}`}
                    className="mt-6 inline-flex w-full items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
                  >
                    Abrir Material e IA
                  </Link>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}