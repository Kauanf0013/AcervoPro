import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Importa direto do núcleo para evitar erro de arquivo de teste no build do Next.js
// eslint-disable-next-line @typescript-eslint/no-require-imports
const pdfParse = require("pdf-parse/lib/pdf-parse.js");

interface ChatMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

interface PdfTextItem {
  str: string;
}

interface PdfPageData {
  getTextContent: () => Promise<{ items: PdfTextItem[] }>;
}

async function baixarBufferPdf(
  supabase: Awaited<ReturnType<typeof createClient>>,
  material: Record<string, unknown>
): Promise<Buffer | null> {
  const possivelUrl =
    (material.file_url as string) ||
    (material.pdf_url as string) ||
    (material.url as string) ||
    (material.storage_path as string) ||
    (material.file_path as string) ||
    "";

  if (!possivelUrl) return null;

  // 1. Tenta baixar diretamente se for uma URL pública ou assinada
  if (possivelUrl.startsWith("http://") || possivelUrl.startsWith("https://")) {
    const res = await fetch(possivelUrl);
    if (res.ok) {
      const arrayBuffer = await res.arrayBuffer();
      return Buffer.from(arrayBuffer);
    }

    // Se a URL do Supabase Storage for privada, extrai bucket e caminho dela
    const matchStorage = possivelUrl.match(/\/storage\/v1\/object\/(?:public|sign|authenticated)\/([^/]+)\/(.+?)(?:\?|$)/);
    if (matchStorage) {
      const bucket = decodeURIComponent(matchStorage[1]);
      const caminho = decodeURIComponent(matchStorage[2]);
      const { data } = await supabase.storage.from(bucket).download(caminho);
      if (data) {
        return Buffer.from(await data.arrayBuffer());
      }
    }
  }

  // 2. Se estiver salvo apenas como caminho relativo, tenta nos buckets comuns
  const buckets = ["materials", "materiais", "pdfs", "acervo", "files"];
  for (const bucket of buckets) {
    const caminhoLimpo = possivelUrl.replace(new RegExp(`^${bucket}/`), "");
    const { data } = await supabase.storage.from(bucket).download(caminhoLimpo);
    if (data) {
      return Buffer.from(await data.arrayBuffer());
    }
  }

  return null;
}

async function extrairPaginasPdf(buffer: Buffer): Promise<string[]> {
  const paginas: string[] = [];

  await pdfParse(buffer, {
    pagerender: async (pageData: PdfPageData) => {
      const textContent = await pageData.getTextContent();
      const textoPagina = textContent.items
        .map((item) => item.str)
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();

      paginas.push(textoPagina);
      return textoPagina;
    },
  });

  return paginas;
}

function selecionarTrechoRelevante(paginas: string[], pergunta: string): string {
  const totalPaginas = paginas.length;
  if (totalPaginas === 0) return "";

  const indicesPrioritarios = new Set<number>();

  // 1. Detecta se o aluno pediu páginas específicas (ex.: "página 20", "pag 15", "páginas 10 a 12")
  const regexPaginas = /p[aá]g(?:ina)?s?\.?\s*(\d+)(?:\s*(?:a|até|-)\s*(\d+))?/gi;
  let match: RegExpExecArray | null;

  while ((match = regexPaginas.exec(pergunta)) !== null) {
    const inicio = parseInt(match[1], 10);
    const fim = match[2] ? parseInt(match[2], 10) : inicio;

    for (let p = Math.max(1, inicio - 1); p <= Math.min(totalPaginas, fim + 1); p++) {
      indicesPrioritarios.add(p - 1);
    }
  }

  // 2. Busca por palavras-chave da pergunta nas demais páginas
  const palavrasChave = pergunta
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .split(/\s+/)
    .filter((w) => w.length > 3 && !["pagina", "paginas", "sobre", "qual", "quais", "como", "para", "esse", "essa", "isso"].includes(w));

  if (palavrasChave.length > 0) {
    const pontuacoes = paginas.map((texto, idx) => {
      const lower = texto.toLowerCase();
      let score = 0;
      for (const palavra of palavrasChave) {
        if (lower.includes(palavra)) score += 1;
      }
      return { idx, score };
    });

    pontuacoes
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .forEach((item) => indicesPrioritarios.add(item.idx));
  }

  // 3. Garante também as primeiras páginas para visão geral do documento
  for (let i = 0; i < Math.min(3, totalPaginas); i++) {
    indicesPrioritarios.add(i);
  }

  // 4. Monta o texto final respeitando o limite seguro de tokens (~22.000 caracteres)
  const indicesOrdenados = Array.from(indicesPrioritarios).sort((a, b) => a - b);
  const blocos: string[] = [];
  let tamanhoAtual = 0;
  const LIMITE_CARACTERES = 22000;

  for (const idx of indicesOrdenados) {
    const bloco = `=== PÁGINA ${idx + 1} DE ${totalPaginas} ===\n${paginas[idx] || "[Página sem texto selecionável]"}`;
    if (tamanhoAtual + bloco.length > LIMITE_CARACTERES) break;
    blocos.push(bloco);
    tamanhoAtual += bloco.length;
  }

  // Se ainda sobrou espaço, preenche sequencialmente com outras páginas
  for (let idx = 0; idx < totalPaginas; idx++) {
    if (indicesPrioritarios.has(idx)) continue;
    const bloco = `=== PÁGINA ${idx + 1} DE ${totalPaginas} ===\n${paginas[idx] || "[Página sem texto selecionável]"}`;
    if (tamanhoAtual + bloco.length > LIMITE_CARACTERES) break;
    blocos.push(bloco);
    tamanhoAtual += bloco.length;
  }

  return blocos.join("\n\n");
}

export async function POST(request: Request) {
  try {
    const groqApiKey = process.env.GROQ_API_KEY;
    if (!groqApiKey) {
      return NextResponse.json(
        { error: "Chave GROQ_API_KEY não configurada no servidor." },
        { status: 500 }
      );
    }

    const body = await request.json();
    const materialId = body.materialId || body.material_id || body.id;
    const acao = (body.action || body.tipo || body.type || body.mode || "chat").toLowerCase();
    const perguntaUsuario =
      body.message ||
      body.mensagem ||
      body.prompt ||
      body.question ||
      body.pergunta ||
      "";
    const historico: ChatMessage[] = Array.isArray(body.messages || body.historico || body.history)
      ? (body.messages || body.historico || body.history)
      : [];

    const ultimaMensagemHistorico =
      historico.length > 0 ? historico[historico.length - 1]?.content || "" : "";
    const consultaEfetiva = perguntaUsuario || ultimaMensagemHistorico;

    if (!materialId) {
      return NextResponse.json(
        { error: "ID do material não informado." },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const { data: material, error: materialError } = await supabase
      .from("materials")
      .select("*")
      .eq("id", materialId)
      .single();

    if (materialError || !material) {
      return NextResponse.json(
        { error: "Material não encontrado no banco de dados." },
        { status: 404 }
      );
    }

    const tituloMaterial = (material.title || material.name || "Material Acadêmico") as string;
    const descricaoMaterial = (material.description || "") as string;

    // Baixa e extrai o PDF página por página
    let contextoPdf = "";
    let totalPaginas = 0;

    const buffer = await baixarBufferPdf(supabase, material);
    if (buffer) {
      const paginas = await extrairPaginasPdf(buffer);
      totalPaginas = paginas.length;
      contextoPdf = selecionarTrechoRelevante(paginas, consultaEfetiva);
    }

    // Fallback caso o texto já estivesse salvo em coluna do banco
    if (!contextoPdf) {
      const textoBanco =
        (material.extracted_text as string) ||
        (material.content as string) ||
        (material.texto_extraido as string) ||
        "";
      contextoPdf = textoBanco.slice(0, 22000);
    }

    let instrucaoTarefa = "";
    if (acao.includes("resumo")) {
      instrucaoTarefa =
        "Crie um resumo estruturado, didático e completo deste material acadêmico em português do Brasil, usando tópicos e negrito nos conceitos principais.";
    } else if (acao.includes("flashcard")) {
      instrucaoTarefa =
        "Gere 8 flashcards de estudo baseados exclusivamente no conteúdo deste material, com Pergunta (Frente) e Resposta objetiva (Verso).";
    } else if (acao.includes("quiz") || acao.includes("simulado")) {
      instrucaoTarefa =
        "Crie um simulado com 5 questões de múltipla escolha (A, B, C, D) baseadas no conteúdo do material, incluindo o gabarito comentado ao final.";
    } else {
      instrucaoTarefa =
        "Responda à dúvida do aluno usando diretamente o texto extraído das páginas do PDF abaixo. Quando o aluno perguntar sobre uma página específica, cite e explique o que está escrito nela.";
    }

    const systemPrompt = `Você é o Tutor Acadêmico Inteligente do AcervoPro.
Material atual: "${tituloMaterial}" (${totalPaginas > 0 ? `${totalPaginas} páginas` : "PDF"}).
${descricaoMaterial ? `Descrição: ${descricaoMaterial}` : ""}

${instrucaoTarefa}

CONTEÚDO EXTRAÍDO DO PDF:
${contextoPdf || "[Não foi possível extrair texto deste arquivo PDF.]"}`;

    const mensagensGroq: ChatMessage[] = [
      { role: "system", content: systemPrompt },
      ...historico.slice(-6).map((m) => ({
        role: m.role,
        content: m.content,
      })),
    ];

    if (perguntaUsuario && ultimaMensagemHistorico !== perguntaUsuario) {
      mensagensGroq.push({ role: "user", content: perguntaUsuario });
    } else if (mensagensGroq.length === 1) {
      mensagensGroq.push({
        role: "user",
        content: `Gere o conteúdo solicitado (${acao}) com base no material "${tituloMaterial}".`,
      });
    }

    const groqResponse = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${groqApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "llama-3.3-70b-versatile",
        messages: mensagensGroq,
        temperature: 0.3,
        max_tokens: 2048,
      }),
    });

    if (!groqResponse.ok) {
      const erroDetalhe = await groqResponse.text();
      return NextResponse.json(
        { error: `Erro na API da Groq: ${erroDetalhe}` },
        { status: groqResponse.status }
      );
    }

    const groqData = await groqResponse.json();
    const respostaTexto =
      groqData.choices?.[0]?.message?.content || "Não foi possível gerar uma resposta.";

    return NextResponse.json({
      reply: respostaTexto,
      answer: respostaTexto,
      response: respostaTexto,
      content: respostaTexto,
      result: respostaTexto,
    });
  } catch (error) {
    const mensagemErro = error instanceof Error ? error.message : "Erro interno ao processar estudo.";
    return NextResponse.json({ error: mensagemErro }, { status: 500 });
  }
}