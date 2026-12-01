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
  buscaInicial?: string;
}

export default function ExploradorAcervo({
  cursos,
  disciplinas,
  materiais,
  buscaInicial = "",
}: ExploradorAcervoProps) {
  const [cursoSelecionadoId, setCursoSelecionadoId] = useState<string | null>(null);
  const [disciplinaSelecionadaId, setDisciplinaSelecionadaId] = useState<string | null>(null);
  const [busca, setBusca] = useState(buscaInicial);

  const cursoAtual = useMemo(
    () => cursos.find((c) => c.id === cursoSelecionadoId) || null,
    [cursos, cursoSelecionadoId]
  );

  const disciplinaAtual = useMemo(
    () => disciplinas.find((d) => d.id === disciplinaSelecionadaId) || null,
    [disciplinas, disciplinaSelecionadaId]
  );

  const cursosFiltrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    if (!termo) return cursos;
    return cursos.filter(
      (c) =>
        (c.nome || c.titulo || "").toLowerCase().includes(termo) ||
        (c.codigo || "").toLowerCase().includes(termo)
    );
  }, [cursos, busca]);

  const disciplinasDoCurso = useMemo(() => {
    if (!cursoSelecionadoId) return [];
    const termo = busca.trim().toLowerCase();
    return disciplinas.filter(
      (d) =>
        d.curso_id === cursoSelecionadoId &&
        (!termo ||
          (d.nome || d.titulo || "").toLowerCase().includes(termo) ||
          (d.codigo || "").toLowerCase().includes(termo))
    );
  }, [disciplinas, cursoSelecionadoId, busca]);

  const materiaisDaDisciplina = useMemo(() => {
    if (!disciplinaSelecionadaId) return [];
    const termo = busca.trim().toLowerCase();
    return materiais.filter(
      (m) =>
        m.disciplina_id === disciplinaSelecionadaId &&
        (!termo || (m.titulo || m.nome || "").toLowerCase().includes(termo))
    );
  }, [materiais, disciplinaSelecionadaId, busca]);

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
      {/* Navegação por Etapas (Breadcrumb) */}
      <nav className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm shadow-sm">
        <button
          type="button"
          onClick={voltarParaCursos}
          className={`transition ${
            !cursoAtual
              ? "font-bold text-indigo-600"
              : "font-medium text-slate-600 hover:text-indigo-600"
          }`}
        >
          1. Cursos
        </button>

        {cursoAtual && (
          <>
            <span className="text-slate-400">/</span>
            <button
              type="button"
              onClick={voltarParaDisciplinas}
              className={`transition ${
                !disciplinaAtual
                  ? "font-bold text-indigo-600"
                  : "font-medium text-slate-600 hover:text-indigo-600"
              }`}
            >
              2. Grade de {cursoAtual.nome || cursoAtual.titulo}
            </button>
          </>
        )}

        {disciplinaAtual && (
          <>
            <span className="text-slate-400">/</span>
            <span className="font-bold text-indigo-600">
              3. Acervo: {disciplinaAtual.nome || disciplinaAtual.titulo}
            </span>
          </>
        )}
      </nav>

      {/* Cabeçalho da Etapa + Campo de Filtro */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            {!cursoAtual && "Selecione o seu Curso"}
            {cursoAtual &&
              !disciplinaAtual &&
              `Grade de Disciplinas — ${cursoAtual.nome || cursoAtual.titulo}`}
            {disciplinaAtual &&
              `Acervo de Materiais — ${disciplinaAtual.nome || disciplinaAtual.titulo}`}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {!cursoAtual && "Escolha um curso abaixo para abrir a grade de disciplinas."}
            {cursoAtual &&
              !disciplinaAtual &&
              "Clique em uma disciplina da grade para acessar as apostilas e materiais."}
            {disciplinaAtual &&
              "Escolha um material em PDF para abrir a sala de estudos com Inteligência Artificial."}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder={
              !cursoAtual
                ? "Filtrar cursos..."
                : !disciplinaAtual
                ? "Filtrar disciplinas..."
                : "Filtrar materiais..."
            }
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 shadow-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 sm:w-72"
          />
          {busca && (
            <button
              type="button"
              onClick={() => setBusca("")}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              Limpar
            </button>
          )}
        </div>
      </div>

      {/* ETAPA 1: CURSOS */}
      {!cursoAtual && (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {cursosFiltrados.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <p className="text-slate-600">Nenhum curso encontrado com esse filtro.</p>
              {busca && (
                <button
                  type="button"
                  onClick={() => setBusca("")}
                  className="mt-3 text-sm font-semibold text-indigo-600 hover:underline"
                >
                  Mostrar todos os cursos
                </button>
              )}
            </div>
          ) : (
            cursosFiltrados.map((curso) => {
              const qtdDisciplinas = disciplinas.filter((d) => d.curso_id === curso.id).length;
              return (
                <button
                  key={curso.id}
                  type="button"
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
                      <p className="mt-2 line-clamp-2 text-sm text-slate-600">{curso.descricao}</p>
                    )}
                  </div>

                  <div className="mt-6 flex items-center text-sm font-semibold text-indigo-600">
                    Abrir grade de disciplinas →
                  </div>
                </button>
              );
            })
          )}
        </div>
      )}

      {/* ETAPA 2: GRADE DE DISCIPLINAS */}
      {cursoAtual && !disciplinaAtual && (
        <div className="space-y-4">
          <button
            type="button"
            onClick={voltarParaCursos}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-indigo-600"
          >
            ← Voltar para os cursos
          </button>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {disciplinasDoCurso.length === 0 ? (
              <p className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">
                Nenhuma disciplina cadastrada na grade deste curso ainda.
              </p>
            ) : (
              disciplinasDoCurso.map((disc) => {
                const qtdMateriais = materiais.filter((m) => m.disciplina_id === disc.id).length;
                return (
                  <button
                    key={disc.id}
                    type="button"
                    onClick={() => selecionarDisciplina(disc.id)}
                    className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-400 hover:shadow-md"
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
                      <h2 className="mt-3 text-base font-bold text-slate-900 group-hover:text-emerald-700">
                        {disc.nome || disc.titulo}
                      </h2>
                      {disc.descricao && (
                        <p className="mt-1.5 line-clamp-2 text-xs text-slate-600">
                          {disc.descricao}
                        </p>
                      )}
                    </div>

                    <div className="mt-5 flex items-center text-sm font-semibold text-emerald-700">
                      Ver acervo de materiais →
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ETAPA 3: ACERVO DE MATERIAIS DA DISCIPLINA */}
      {cursoAtual && disciplinaAtual && (
        <div className="space-y-4">
          <button
            type="button"
            onClick={voltarParaDisciplinas}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-indigo-600"
          >
            ← Voltar para a grade de {cursoAtual.nome || cursoAtual.titulo}
          </button>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {materiaisDaDisciplina.length === 0 ? (
              <p className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">
                Nenhum material disponível no acervo desta disciplina ainda.
              </p>
            ) : (
              materiaisDaDisciplina.map((mat) => (
                <div
                  key={mat.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:shadow-md"
                >
                  <div>
                    <span className="inline-flex rounded-lg bg-violet-50 px-2.5 py-1 text-xs font-semibold text-violet-700">
                      PDF + Sala de Estudos IA
                    </span>
                    <h3 className="mt-4 text-lg font-bold text-slate-900">
                      {mat.titulo || mat.nome}
                    </h3>
                    {mat.descricao && (
                      <p className="mt-2 text-sm text-slate-600">{mat.descricao}</p>
                    )}
                  </div>

                  <Link
                    href={`/acervo/${mat.id}`}
                    className="mt-6 inline-flex w-full items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
                  >
                    Abrir Material e Estudar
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