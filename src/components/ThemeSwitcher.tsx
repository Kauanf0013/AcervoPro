"use client";

import { useEffect, useState } from "react";

export type ThemeMode = "light" | "sepia" | "dark";

const OPCOES_TEMA: { id: ThemeMode; label: string; corBolinha: string; titulo: string }[] = [
  {
    id: "light",
    label: "Branco",
    corBolinha: "bg-white border-slate-400",
    titulo: "Tela clara padrão",
  },
  {
    id: "sepia",
    label: "Luz Amarela",
    corBolinha: "bg-amber-200 border-amber-500",
    titulo: "Tom amarelado que reduz o cansaço visual",
  },
  {
    id: "dark",
    label: "Noturno",
    corBolinha: "bg-zinc-900 border-zinc-500",
    titulo: "Modo escuro / preto",
  },
];

export function aplicarTemaNoDocumento(tema: ThemeMode) {
  if (typeof document === "undefined") return;
  document.documentElement.setAttribute("data-theme", tema);
  localStorage.setItem("acervopro-theme", tema);
}

export function ThemeSwitcher() {
  const [temaAtual, setTemaAtual] = useState<ThemeMode>("light");

  useEffect(() => {
    const salvo = localStorage.getItem("acervopro-theme") as ThemeMode | null;
    if (salvo === "light" || salvo === "sepia" || salvo === "dark") {
      setTemaAtual(salvo);
      aplicarTemaNoDocumento(salvo);
    }
  }, []);

  function selecionarTema(novoTema: ThemeMode) {
    setTemaAtual(novoTema);
    aplicarTemaNoDocumento(novoTema);
  }

  return (
    <div
      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1"
      role="group"
      aria-label="Cor da tela"
    >
      {OPCOES_TEMA.map((opcao) => {
        const ativo = temaAtual === opcao.id;
        return (
          <button
            key={opcao.id}
            type="button"
            title={opcao.titulo}
            onClick={() => selecionarTema(opcao.id)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
              ativo
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <span className={`h-2.5 w-2.5 rounded-full border ${opcao.corBolinha}`} />
            <span className="hidden sm:inline">{opcao.label}</span>
          </button>
        );
      })}
    </div>
  );
}