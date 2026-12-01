import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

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

let modeloGroqCache: string | null = null;

async function resolverModeloGroq(groqApiKey: string, ignorarCache = false): Promise<string> {
  if (process.env.GROQ_MODEL?.trim()) {
    return process.env.GROQ_MODEL.trim();
  }

  if (!ignorarCache && modeloGroqCache) {
    return modeloGroqCache;
  }

  try {
    const res = await fetch("https://api.groq.com/openai/v1/models", {
      headers: {
        Authorization: `Bearer ${groqApiKey}`,
      },
    });

    if (res.ok) {
      const payload = (await res.json()) as {
        data?: { id?: string; active?: boolean }[];
      };

      const modelosDisponiveis = (payload.data || [])
        .filter((m) => m.id && m.active !== false)
        .map((m) => m.id as string)
        .filter(
          (id) =>
            !/(whisper|guard|tts|playai|distil-whisper|embedding|moderation)/i.test(id)
        );

      const prioridades = [
        /llama-4.*maverick/i,
        /llama-4.*scout/i,
        /llama-3\.3-70b/i,
        /gpt-oss-120b/i,
        /qwen.*32b/i,
        /llama-3\.1-70b/i,
        /llama-3\.1-8b-instant/i,
        /gpt-oss-20b/i,
        /gemma2-9b/i,
      ];

      for (const regex of prioridades) {
        const encontrado = modelosDisponiveis.find((id) => regex.test(id));
        if (encontrado) {
          modeloGroqCache = encontrado;
          return encontrado;
        }
      }

      if (modelosDisponiveis.length > 0) {
        modeloGroqCache = modelosDisponiveis[0];
        return modelosDisponiveis[0];
      }
    }
  } catch {
    // Segue para o fallback caso falhe a listagem
  }

  return "llama-3.1-8b-instant";
}

function extrairJsonSeguro(raw: string) {
  const limpo = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  return JSON.parse(limpo);
}

function extrairUrlDownloadDireto(urlBruta: string): string {
  const url = urlBruta.trim();

  const matchDrivePath = url.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (matchDrivePath) {
    return `https://drive.google.com/uc?export=download&id=${matchDrivePath[1]}`;
  }

  const matchDriveQuery = url.match(/drive\.google\.com\/(?:open|uc)\?.*?id=([a-zA-Z0-9_-]+)/);
  if (matchDriveQuery) {
    return `https://drive.google.com/uc?export=download&id=${matchDriveQuery[1]}`;
  }

  return url;
}

async function baixarBufferPdf(
  supabase: Awaited<ReturnType<typeof createClient>>,
  material: Record<string, unknown>
): Promise<Buffer | null> {
  const possivelUrl =
    (material.external_url as string) ||
    (material.file_url as string) ||
    (material.file_path as string) ||
    (material.file_name as string) ||
    "";

  if (!possivelUrl) return null;

  // 1. Links externos (Google Drive público ou link direto de PDF)
  if (possivelUrl.startsWith("http://") || possivelUrl.startsWith("https://")) {
    const urlParaBaixar = extrairUrlDownloadDireto(possivelUrl);
    const res = await fetch(urlParaBaixar, { redirect: "follow" });

    if (res.ok) {
      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("text/html")) {
        const arrayBuffer = await res.arrayBuffer();
        return Buffer.from(arrayBuffer);
      }
    }
    return null;
  }

  // 2. Arquivo armazenado no bucket "materials" do Supabase Storage
  const { data } = await supabase.storage.from("materials").download(possivelUrl);
  if (data) {
    return Buffer.from(await data.arrayBuffer());
  }

  return null;
}

async function extrairPaginasPdf(buffer: Buffer): Promise<string[]> {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const pdfParse = require("pdf-parse/lib/pdf-parse.js");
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

  // Detecta pedidos por páginas específicas (ex.: "página 20", "pag 15", "páginas 10 a 12")
  const regexPaginas = /p[aá]g(?:ina)?s?\.?\s*(\d+)(?:\s*(?:a|até|-)\s*(\d+))?/gi;
  let match: RegExpExecArray | null;

  while ((match = regexPaginas.exec(pergunta)) !== null) {
    const inicio = parseInt(match[1], 10);
    const fim = match[2] ? parseInt(match[2], 10) : inicio;

    for (let p = Math.max(1, inicio - 1); p <= Math.min(totalPaginas, fim + 1); p++) {
      indicesPrioritarios.add(p - 1);
    }
  }

  // Busca por palavras-chave da pergunta
  const palavrasChave = pergunta
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .split(/\s+/)
    .filter(
      (w) =>
        w.length > 3 &&
        ![
          "pagina",
          "paginas",
          "sobre",
          "qual",
          "quais",
          "como",
          "para",
          "esse",
          "essa",
          "isso",
        ].includes(w)
    );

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

  // Garante as 3 primeiras páginas para visão geral
  for (let i = 0; i < Math.min(3, totalPaginas); i++) {
    indicesPrioritarios.add(i);
  }

  const indicesOrdenados = Array.from(indicesPrioritarios).sort((a, b) => a - b);
  const blocos: string[] = [];
  let tamanhoAtual = 0;
  const LIMITE_CARACTERES = 22000;

  for (const idx of indicesOrdenados) {
    const bloco = `=== PÁGINA ${idx + 1} DE ${totalPaginas} ===\n${
      paginas[idx] || "[Página sem texto selecionável]"
    }`;
    if (tamanhoAtual + bloco.length > LIMITE_CARACTERES) break;
    blocos.push(bloco);
    tamanhoAtual += bloco.length;
  }

  for (let idx = 0; idx < totalPaginas; idx++) {
    if (indicesPrioritarios.has(idx)) continue;
    const bloco = `=== PÁGINA ${idx + 1} DE ${totalPaginas} ===\n${
      paginas[idx] || "[Página sem texto selecionável]"
    }`;
    if (tamanhoAtual + bloco.length > LIMITE_CARACTERES) break;
    blocos.push(bloco);
    tamanhoAtual += bloco.length;
  }

  return blocos.join("\n\n");
}

async function chamarGroq(
  groqApiKey: string,
  messages: ChatMessage[],
  jsonMode = false
): Promise<string> {
  let modelo = await resolverModeloGroq(groqApiKey);

  for (let tentativa = 0; tentativa < 2; tentativa++) {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${groqApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: modelo,
        messages,
        temperature: 0.3,
        max_tokens: 2500,
        ...(jsonMode ? { response_format: { type: "json_object" } } : {}),
      }),
    });

    if (response.ok) {
      const data = await response.json();
      return data.choices?.[0]?.message?.content || "";
    }

    const detalhe = await response.text();
    if (tentativa === 0 && detalhe.includes("model_not_found")) {
      modeloGroqCache = null;
      modelo = await resolverModeloGroq(groqApiKey, true);
      continue;
    }

    throw new Error(`Erro na API da Groq (${modelo}): ${detalhe}`);
  }

  throw new Error("Nenhum modelo ativo foi encontrado na sua conta da Groq.");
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
    const materialId = body.materialId;
    const mode = (body.mode || "chat") as "resumo" | "flashcards" | "quiz" | "chat";
    const customPrompt = String(body.customPrompt || "").trim();
    const avoidItems: string[] = Array.isArray(body.avoidItems) ? body.avoidItems : [];
    const historico: ChatMessage[] = Array.isArray(body.messages) ? body.messages : [];

    if (!materialId) {
      return NextResponse.json({ error: "ID do material não informado." }, { status: 400 });
    }

    const supabase = await createClient();
    const { data: material, error: materialError } = await supabase
      .from("materials")
      .select("*")
      .eq("id", materialId)
      .single();

    if (materialError || !material) {
      return NextResponse.json({ error: "Material não encontrado." }, { status: 404 });
    }

    const tituloMaterial = String(material.title || "Material Acadêmico");
    const descricaoMaterial = String(material.description || "");
    const linkReferencia = String(material.external_url || "");

    const ultimaPergunta =
      historico.length > 0 ? historico[historico.length - 1]?.content || "" : customPrompt;

    let contextoPdf = "";
    let totalPaginas = 0;

    try {
      const buffer = await baixarBufferPdf(supabase, material);
      if (buffer) {
        const paginas = await extrairPaginasPdf(buffer);
        totalPaginas = paginas.length;
        contextoPdf = selecionarTrechoRelevante(paginas, ultimaPergunta);
      }
    } catch {
      // Se o link não for um PDF direto (ex.: YouTube), segue usando título e descrição
    }

    const baseContexto = `Material: "${tituloMaterial}" (${totalPaginas > 0 ? `${totalPaginas} páginas` : "Link / Documento"}).
${descricaoMaterial ? `Descrição: ${descricaoMaterial}` : ""}
${linkReferencia ? `Link de referência: ${linkReferencia}` : ""}

CONTEÚDO EXTRAÍDO DO DOCUMENTO:
${contextoPdf || "[Material sem texto PDF direto (ex.: videoaula ou link externo). Baseie-se no título, descrição e conteúdo acadêmico da disciplina.]"}`;

    // 1. MODO RESUMO / MAPA MENTAL
    if (mode === "resumo") {
      const promptResumo = `Você é um professor universitário. Gere um resumo didático em português do Brasil sobre o material abaixo.
${customPrompt ? `Instrução adicional do aluno: ${customPrompt}` : ""}

Responda EXCLUSIVAMENTE em JSON válido com esta estrutura exata:
{
  "overview": "Visão geral clara de 1 parágrafo",
  "fullText": ["Parágrafo corrido 1 explicando o tema", "Parágrafo corrido 2 aprofundando os conceitos", "Parágrafo corrido 3 com aplicações"],
  "topics": [
    {
      "title": "Nome do Tópico",
      "summary": "Explicação objetiva do tópico",
      "keyPoints": ["Ponto-chave 1", "Ponto-chave 2"]
    }
  ],
  "examTips": ["Dica de prova 1", "Dica de prova 2"]
}

${baseContexto}`;

      const raw = await chamarGroq(groqApiKey, [{ role: "user", content: promptResumo }], true);
      const parsed = extrairJsonSeguro(raw);
      return NextResponse.json({ content: parsed });
    }

    // 2. MODO FLASHCARDS
    if (mode === "flashcards") {
      const promptCards = `Crie 8 flashcards de estudo em português do Brasil baseados no material abaixo.
${customPrompt ? `Foco solicitado pelo aluno: ${customPrompt}` : ""}
${avoidItems.length > 0 ? `NÃO repita estas perguntas já criadas: ${avoidItems.join(" | ")}` : ""}

Responda EXCLUSIVAMENTE em JSON válido com esta estrutura exata:
{
  "cards": [
    {
      "front": "Pergunta ou conceito objetivo",
      "back": "Resposta clara e direta"
    }
  ]
}

${baseContexto}`;

      const raw = await chamarGroq(groqApiKey, [{ role: "user", content: promptCards }], true);
      const parsed = extrairJsonSeguro(raw);
      return NextResponse.json({ content: parsed });
    }

    // 3. MODO QUIZ
    if (mode === "quiz") {
      const promptQuiz = `Crie 5 questões de múltipla escolha de nível universitário em português do Brasil baseadas no material abaixo.
${customPrompt ? `Foco solicitado pelo aluno: ${customPrompt}` : ""}
${avoidItems.length > 0 ? `NÃO repita estas questões já criadas: ${avoidItems.join(" | ")}` : ""}

Responda EXCLUSIVAMENTE em JSON válido com esta estrutura exata:
{
  "questions": [
    {
      "question": "Enunciado da questão",
      "options": ["Alternativa A", "Alternativa B", "Alternativa C", "Alternativa D"],
      "correctIndex": 0,
      "explanation": "Explicação breve do porquê esta alternativa está correta"
    }
  ]
}

${baseContexto}`;

      const raw = await chamarGroq(groqApiKey, [{ role: "user", content: promptQuiz }], true);
      const parsed = extrairJsonSeguro(raw);
      return NextResponse.json({ content: parsed });
    }

    // 4. MODO CHAT
    const systemChat = `Você é o Tutor Acadêmico Inteligente do AcervoPro.
Responda em português do Brasil de forma didática usando o conteúdo extraído do material abaixo.
Quando o aluno perguntar por uma página específica (ex.: "página 20"), cite e explique diretamente o trecho correspondente daquela página.

${baseContexto}`;

    const mensagensChat: ChatMessage[] = [
      { role: "system", content: systemChat },
      ...historico.slice(-8).map((m) => ({ role: m.role, content: m.content })),
    ];

    const reply = await chamarGroq(groqApiKey, mensagensChat, false);
    return NextResponse.json({ reply });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Erro ao processar solicitação da IA.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}