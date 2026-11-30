import { NextResponse } from 'next/server'
import { extractText } from 'unpdf'
import { createClient } from '@/lib/supabase/server'

interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 })
    }

    const body = await request.json()
    const {
      materialId,
      mode,
      forceRefresh,
      customPrompt,
      avoidItems,
      messages,
    }: {
      materialId?: string
      mode?: string
      forceRefresh?: boolean
      customPrompt?: string
      avoidItems?: string[]
      messages?: ChatMessage[]
    } = body

    if (!materialId || !mode || !['resumo', 'flashcards', 'quiz', 'chat'].includes(mode)) {
      return NextResponse.json({ error: 'Parâmetros inválidos.' }, { status: 400 })
    }

    const cleanCustomPrompt = (customPrompt || '').trim()

    // 1. Verifica cache no banco (apenas para modos estruturados sem instrução personalizada)
    if (mode !== 'chat' && !forceRefresh && !cleanCustomPrompt) {
      const { data: cached } = await supabase
        .from('material_ai_guides')
        .select('content')
        .eq('material_id', materialId)
        .eq('mode', mode)
        .maybeSingle()

      if (cached?.content) {
        return NextResponse.json({ content: cached.content, cached: true })
      }
    }

    // 2. Busca os dados do material
    const { data: material, error: matError } = await supabase
      .from('materials')
      .select('id, title, file_path')
      .eq('id', materialId)
      .single()

    if (matError || !material) {
      return NextResponse.json({ error: 'Material não encontrado.' }, { status: 404 })
    }

    const apiKey = process.env.GROQ_API_KEY
    if (!apiKey) {
      return NextResponse.json(
        { error: 'Chave GROQ_API_KEY não configurada no arquivo .env.local.' },
        { status: 500 }
      )
    }

    // 3. Baixa o PDF do Supabase Storage e extrai o texto
    const { data: fileBlob, error: downloadError } = await supabase.storage
      .from('materials')
      .download(material.file_path)

    if (downloadError || !fileBlob) {
      return NextResponse.json(
        { error: 'Não foi possível ler o arquivo PDF no armazenamento.' },
        { status: 500 }
      )
    }

    const arrayBuffer = await fileBlob.arrayBuffer()
    const { text } = await extractText(new Uint8Array(arrayBuffer), { mergePages: true })
    const pdfText = (text || '').trim()

    if (pdfText.length < 40) {
      return NextResponse.json(
        { error: 'Este PDF parece ser uma imagem digitalizada sem texto selecionável.' },
        { status: 400 }
      )
    }

    const truncatedText = pdfText.slice(0, 14000)

    // 4. Lista os modelos ativos liberados na sua chave Groq
    const modelsRes = await fetch('https://api.groq.com/openai/v1/models', {
      headers: { Authorization: `Bearer ${apiKey}` },
    })

    let candidateModels = ['llama-3.1-8b-instant']
    if (modelsRes.ok) {
      const modelsData = await modelsRes.json()
      const availableIds: string[] = (modelsData?.data || []).map(
        (m: { id: string }) => m.id
      )

      const chatModels = availableIds.filter(
        (id) =>
          !id.includes('whisper') &&
          !id.includes('guard') &&
          !id.includes('tts') &&
          !id.includes('orpheus') &&
          !id.includes('playai') &&
          !id.includes('embed')
      )

      const preferredOrder = [
        'llama-3.1-8b-instant',
        'openai/gpt-oss-20b',
        'openai/gpt-oss-120b',
        'meta-llama/llama-4-scout-17b-16e-instruct',
        'meta-llama/llama-4-maverick-17b-128e-instruct',
        'llama-3.3-70b-versatile',
        'qwen/qwen3-32b',
        'qwen/qwen3.8-27b',
      ]

      const sorted = [
        ...preferredOrder.filter((id) => chatModels.includes(id)),
        ...chatModels.filter((id) => !preferredOrder.includes(id)),
      ]

      if (sorted.length > 0) {
        candidateModels = sorted.slice(0, 4)
      }
    }

    // 5. MODO CHAT DIRETO (Perguntas livres do aluno sobre o PDF)
    if (mode === 'chat') {
      const recentMessages = Array.isArray(messages) ? messages.slice(-6) : []
      if (recentMessages.length === 0) {
        return NextResponse.json({ error: 'Envie uma pergunta para a IA.' }, { status: 400 })
      }

      let replyText = ''
      let lastError = 'Falha ao consultar a IA.'

      for (const model of candidateModels) {
        const groqResponse = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model,
            messages: [
              {
                role: 'system',
                content: `Você é um tutor universitário especialista ajudando um aluno a estudar o material "${material.title}".
Regras obrigatórias de resposta:
1. Responda sempre em português do Brasil, em linguagem clara, fluida e didática (explique os conceitos em parágrafos bem conectados em vez de fazer apenas listas secas de sumário).
2. NUNCA use códigos LaTeX como \\[ \\], \\( \\), \\frac ou \\partial. Escreva fórmulas matemáticas usando símbolos limpos e legíveis (ex: J = -D · (ΔC / Δx), Π = i·C·R·T, E = h·ν = h·c / λ, t₁/₂ = ln(2) / λ).
3. Conclua sempre todos os tópicos que iniciar, sem deixar frases ou seções inacabadas no final.

CONTEÚDO DO PDF:
${truncatedText}`,
              },
              ...recentMessages,
            ],
            max_tokens: 3500,
            temperature: 0.4,
          }),
        })

        if (groqResponse.ok) {
          const groqData = await groqResponse.json()
          const content = groqData?.choices?.[0]?.message?.content || ''
          replyText = content.replace(/<think>[\s\S]*?<\/think>/gi, '').trim()
          if (replyText) break
        } else {
          const errDetail = await groqResponse.text()
          lastError = `Erro na API da Groq (${model}): ${errDetail}`
          if (groqResponse.status === 429) continue
          break
        }
      }

      if (!replyText) {
        return NextResponse.json({ error: lastError }, { status: 502 })
      }

      return NextResponse.json({ reply: replyText })
    }

    // 6. MODOS ESTRUTURADOS (Resumo, Flashcards, Quiz) com suporte a pedidos personalizados
    const extraInstructionBlock = cleanCustomPrompt
      ? `\nPEDIDO PERSONALIZADO DO ALUNO (siga rigorosamente): ${cleanCustomPrompt}\n`
      : ''

    const avoidBlock =
      Array.isArray(avoidItems) && avoidItems.length > 0
        ? `\nIMPORTANTE: Crie itens COMPLETAMENTE NOVOS e DIFERENTES destes que já foram gerados anteriormente:\n- ${avoidItems
            .slice(0, 15)
            .join('\n- ')}\n`
        : ''

    const prompts: Record<string, string> = {
      resumo: `Analise o conteúdo do material acadêmico "${material.title}" abaixo e gere um resumo completo e didático em português do Brasil, oferecendo tanto uma versão em texto corrido quanto uma divisão por tópicos.
Não use códigos LaTeX (como \\frac ou \\[); escreva fórmulas com símbolos legíveis (ex: ΔU = Q - W).
${extraInstructionBlock}
Retorne APENAS um objeto JSON válido (sem texto antes ou depois e sem blocos markdown) neste formato exato:
{
  "overview": "Visão geral clara do material em 1 parágrafo curto",
  "fullText": [
    "Primeiro parágrafo explicativo em texto corrido, fluido e bem conectado, introduzindo o tema e os conceitos centrais.",
    "Segundo parágrafo aprofundando o desenvolvimento, regras, métodos ou exemplos do material.",
    "Terceiro parágrafo sintetizando as aplicações práticas e conclusões importantes do conteúdo."
  ],
  "topics": [
    {
      "title": "Nome do tópico",
      "summary": "Explicação objetiva e detalhada do tópico",
      "keyPoints": ["Ponto-chave 1", "Ponto-chave 2"]
    }
  ],
  "examTips": ["Dica importante que costuma cair em prova 1", "Dica 2"]
}

CONTEÚDO DO PDF:
${truncatedText}`,
      flashcards: `Analise o conteúdo do material acadêmico "${material.title}" abaixo e crie 8 flashcards de estudo em português do Brasil cobrindo os conceitos mais importantes.
${extraInstructionBlock}${avoidBlock}
Retorne APENAS um objeto JSON válido (sem texto antes ou depois e sem blocos markdown) neste formato exato:
{
  "cards": [
    {
      "front": "Pergunta direta ou conceito-chave",
      "back": "Resposta clara, precisa e objetiva"
    }
  ]
}

CONTEÚDO DO PDF:
${truncatedText}`,
      quiz: `Analise o conteúdo do material acadêmico "${material.title}" abaixo e crie um simulado com 5 questões de múltipla escolha em português do Brasil, nível universitário.
${extraInstructionBlock}${avoidBlock}
Retorne APENAS um objeto JSON válido (sem texto antes ou depois e sem blocos markdown) neste formato exato:
{
  "questions": [
    {
      "question": "Enunciado da questão",
      "options": ["Alternativa A", "Alternativa B", "Alternativa C", "Alternativa D"],
      "correctIndex": 0,
      "explanation": "Explicação curta do porquê esta alternativa está correta"
    }
  ]
}

CONTEÚDO DO PDF:
${truncatedText}`,
    }

    let rawText = ''
    let lastError = 'Falha ao consultar a IA.'

    for (const model of candidateModels) {
      const groqResponse = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages: [
            {
              role: 'system',
              content:
                'Você é um tutor universitário especialista. Responda sempre em português do Brasil e retorne estritamente um objeto JSON válido, sem markdown.',
            },
            {
              role: 'user',
              content: prompts[mode],
            },
          ],
          max_tokens: 3500,
          temperature: cleanCustomPrompt || (avoidItems && avoidItems.length > 0) ? 0.6 : 0.3,
        }),
      })

      if (groqResponse.ok) {
        const groqData = await groqResponse.json()
        rawText = groqData?.choices?.[0]?.message?.content || ''
        if (rawText) break
      } else {
        const errDetail = await groqResponse.text()
        lastError = `Erro na API da Groq (${model}): ${errDetail}`
        if (groqResponse.status === 429) continue
        break
      }
    }

    if (!rawText) {
      return NextResponse.json({ error: lastError }, { status: 502 })
    }

    const withoutThink = rawText.replace(/<think>[\s\S]*?<\/think>/gi, '').trim()
    const firstBrace = withoutThink.indexOf('{')
    const lastBrace = withoutThink.lastIndexOf('}')

    if (firstBrace === -1 || lastBrace === -1) {
      return NextResponse.json(
        { error: 'A IA não retornou um formato JSON válido para este PDF.' },
        { status: 502 }
      )
    }

    const parsedContent = JSON.parse(withoutThink.slice(firstBrace, lastBrace + 1))

    // Salva no cache quando for a geração padrão
    if (!cleanCustomPrompt && (!avoidItems || avoidItems.length === 0)) {
      await supabase.from('material_ai_guides').upsert(
        {
          material_id: materialId,
          mode,
          content: parsedContent,
        },
        { onConflict: 'material_id,mode' }
      )
    }

    return NextResponse.json({ content: parsedContent, cached: false })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Erro interno ao processar IA.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}