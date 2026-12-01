"use client";

import { useState, useMemo } from "react";
import Link from "next/link";

interface Curso {
  id: string;
  name?: string;
  title?: string;
  nome?: string;
  titulo?: string;
  code?: string | null;
  codigo?: string | null;
  description?: string | null;
  descricao?: string | null;
}

interface Disciplina {
  id: string;
  course_id?: string | null;
  curso_id?: string | null;
  name?: string;
  title?: string;
  nome?: string;
  titulo?: string;
  code?: string | null;
  codigo?: string | null;
  description?: string | null;
  descricao?: string | null;
}

interface VinculoCursoDisciplina {
  course_id: string;
  subject_id: string;
  semester?: number | string | null;
  period?: number | string | null;
}

interface Material {
  id: string;
  subject_id?: string | null;
  disciplina_id?: string | null;
  title?: string;
  name?: string;
  titulo?: string;
  nome?: string;
  description?: string | null;
  descricao?: string | null;
}

interface ExploradorAcervoProps {
  cursos: Curso[];
  disciplinas: Disciplina[];
  vinculos: VinculoCursoDisciplina[];
  materiais: Material[];
  buscaInicial?: string;
}

function getNomeCurso(c: Curso) {
  return c.name || c.title || c.nome || c.titulo || "Curso";
}

function getCodigoCurso(c: Curso) {
  return c.code || c.codigo || "Curso";
}

function getDescricaoCurso(c: Curso) {
  return c.description || c.descricao || null;
}

function getNomeDisciplina(d: Disciplina) {
  return d.name || d.title || d.nome || d.titulo || "Disciplina";
}

function getCodigoDisciplina(d: Disciplina) {
  return d.code || d.codigo || "Disciplina";
}

function getDescricaoDisciplina(d: Disciplina) {
  return d.description || d.descricao || null;
}

function getTituloMaterial(m: Material) {
  return m.title || m.name || m.titulo || m.nome || "Material";
}

function getDescricaoMaterial(m: Material) {
  return m.description || m.descricao || null;
}

export default function ExploradorAcervo({
  cursos,
  disciplinas,
  vinculos,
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

  // Retorna todas as disciplinas vinculadas a um curso específico
  function obterDisciplinasPorCurso(courseId: string) {
    const idsVinculados = new Set(
      vinculos.filter((v) => v.course_id === courseId).map((v) => v.subject_id)
    );

    return disciplinas.filter(
      (d) =>
        idsVinculados.has(d.id) ||
        d.course_id === courseId ||
        d.curso_id === courseId
    );
  }

  const cursosFiltrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    if (!termo) return cursos;
    return cursos.filter(
      (c) =>
        getNomeCurso(c).toLowerCase().includes(termo) ||
        getCodigoCurso(c).toLowerCase().includes(termo)
    );
  }, [cursos, busca]);

  const disciplinasDoCurso = useMemo(() => {
    if (!cursoSelecionadoId) return [];
    const termo = busca.trim().toLowerCase();
    const lista = obterDisciplinasPorCurso(cursoSelecionadoId);

    if (!termo) return lista;
    return lista.filter(
      (d) =>
        getNomeDisciplina(d).toLowerCase().includes(termo) ||
        getCodigoDisciplina(d).toLowerCase().includes(termo)
    );
  }, [disciplinas, vinculos, cursoSelecionadoId, busca]);

  const materiaisDaDisciplina = useMemo(() => {
    if (!disciplinaSelecionadaId) return [];
    const termo = busca.trim().toLowerCase();
    return materiais.filter(
      (m) =>
        (m.subject_id === disciplinaSelecionadaId ||
          m.disciplina_id === disciplinaSelecionadaId) &&
        (!termo || getTituloMaterial(m).toLowerCase().includes(termo))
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
              2. Grade de {getNomeCurso(cursoAtual)}
            </button>
          </>
        )}

        {disciplinaAtual && (
          <>
            <span className="text-slate-400">/</span>
            <span className="font-bold text-indigo-600">
              3. Acervo: {getNomeDisciplina(disciplinaAtual)}
            </span>
          </>
        )}
      </nav>

      {/* Cabeçalho da Etapa + Campo de Filtro */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            {!cursoAtual && "Selecione o seu Curso"}
            {cursoAtual && !disciplinaAtual && `Grade de Disciplinas — ${getNomeCurso(cursoAtual)}`}
            {disciplinaAtual && `Acervo de Materiais — ${getNomeDisciplina(disciplinaAtual)}`}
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
              const qtdDisciplinas = obterDisciplinasPorCurso(curso.id).length;
              const descricao = getDescricaoCurso(curso);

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
                        {getCodigoCurso(curso)}
                      </span>
                      <span className="text-xs font-medium text-slate-500">
                        {qtdDisciplinas} {qtdDisciplinas === 1 ? "disciplina" : "disciplinas"}
                      </span>
                    </div>
                    <h2 className="mt-4 text-lg font-bold text-slate-900 group-hover:text-indigo-600">
                      {getNomeCurso(curso)}
                    </h2>
                    {descricao && (
                      <p className="mt-2 line-clamp-4 text-sm text-slate-600">{descricao}</p>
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
                Nenhuma disciplina vinculada à grade deste curso ainda.
              </p>
            ) : (
              disciplinasDoCurso.map((disc) => {
                const qtdMateriais = materiais.filter(
                  (m) => m.subject_id === disc.id || m.disciplina_id === disc.id
                ).length;
                const vinculo = vinculos.find(
                  (v) => v.course_id === cursoAtual.id && v.subject_id === disc.id
                );
                const periodo = vinculo?.semester || vinculo?.period;
                const descricao = getDescricaoDisciplina(disc);

                return (
                  <button
                    key={disc.id}
                    type="button"
                    onClick={() => selecionarDisciplina(disc.id)}
                    className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-400 hover:shadow-md"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className="inline-flex rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                            {getCodigoDisciplina(disc)}
                          </span>
                          {periodo && (
                            <span className="inline-flex rounded-lg bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600">
                              {periodo}º Período
                            </span>
                          )}
                        </div>
                        <span className="text-xs font-medium text-slate-500">
                          {qtdMateriais} {qtdMateriais === 1 ? "material" : "materiais"}
                        </span>
                      </div>
                      <h2 className="mt-3 text-base font-bold text-slate-900 group-hover:text-emerald-700">
                        {getNomeDisciplina(disc)}
                      </h2>
                      {descricao && (
                        <p className="mt-1.5 line-clamp-3 text-xs text-slate-600">{descricao}</p>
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
            ← Voltar para a grade de {getNomeCurso(cursoAtual)}
          </button>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {materiaisDaDisciplina.length === 0 ? (
              <p className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">
                Nenhum material disponível no acervo desta disciplina ainda.
              </p>
            ) : (
              materiaisDaDisciplina.map((mat) => {
                const descricao = getDescricaoMaterial(mat);
                return (
                  <div
                    key={mat.id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:shadow-md"
                  >
                    <div>
                      <span className="inline-flex rounded-lg bg-violet-50 px-2.5 py-1 text-xs font-semibold text-violet-700">
                        PDF + Sala de Estudos IA
                      </span>
                      <h3 className="mt-4 text-lg font-bold text-slate-900">
                        {getTituloMaterial(mat)}
                      </h3>
                      {descricao && (
                        <p className="mt-2 text-sm text-slate-600">{descricao}</p>
                      )}
                    </div>

                    <Link
                      href={`/acervo/${mat.id}`}
                      className="mt-6 inline-flex w-full items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
                    >
                      Abrir Material e Estudar
                    </Link>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}