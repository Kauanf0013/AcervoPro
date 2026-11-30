'use client'

import { useState } from 'react'

interface StudyWorkspaceProps {
  materialId: string
  pdfUrl: string | null
  fileName: string
}

interface SummaryData {
  overview: string
  fullText?: string[]
  topics: { title: string; summary: string; keyPoints: string[] }[]
  examTips: string[]
}

interface FlashcardItem {
  front: string
  back: string
}

interface QuizQuestion {
  question: string
  options: string[]
  correctIndex: number
  explanation: string
}

interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

function renderInlineBold(text: string) {
  const cleaned = text.replace(/\\\[|\\\]|\\\(|\\\)/g, '')
  const parts = cleaned.split(/(\*\*[^*]+\*\*)/g)
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={i} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      )
    }
    return <span key={i}>{part}</span>
  })
}

function FormattedChatText({ content }: { content: string }) {
  const lines = content.split('\n')

  return (
    <div className="space-y-2 text-sm leading-relaxed text-slate-800">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim()
        if (!line) return <div key={idx} className="h-1" />

        if (line === '---' || line === '***') {
          return <hr key={idx} className="my-3 border-slate-200" />
        }

        if (line.startsWith('### ')) {
          return (
            <h4 key={idx} className="pt-2 text-sm font-bold text-[#2563EB]">
              {renderInlineBold(line.replace(/^###\s+/, ''))}
            </h4>
          )
        }

        if (line.startsWith('## ')) {
          return (
            <h3 key={idx} className="pt-3 text-base font-bold text-[#3F4E3C]">
              {renderInlineBold(line.replace(/^##\s+/, ''))}
            </h3>
          )
        }

        if (line.startsWith('# ')) {
          return (
            <h2 key={idx} className="pt-3 text-lg font-bold text-slate-900">
              {renderInlineBold(line.replace(/^#\s+/, ''))}
            </h2>
          )
        }

        if (/^[-*•]\s+/.test(line)) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#3F4E3C]" />
              <div>{renderInlineBold(line.replace(/^[-*•]\s+/, ''))}</div>
            </div>
          )
        }

        if (/^\d+\.\s+/.test(line)) {
          const match = line.match(/^(\d+\.)\s+(.*)$/)
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="font-semibold text-[#2563EB]">{match?.[1]}</span>
              <div>{renderInlineBold(match?.[2] || line)}</div>
            </div>
          )
        }

        return <p key={idx}>{renderInlineBold(line)}</p>
      })}
    </div>
  )
}

export function StudyWorkspace({ materialId, pdfUrl, fileName }: StudyWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<'pdf' | 'resumo' | 'flashcards' | 'quiz' | 'chat'>('pdf')
  const [summaryFormat, setSummaryFormat] = useState<'topicos' | 'texto'>('topicos')
  const [loadingMode, setLoadingMode] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  // Dados gerados pela IA
  const [summary, setSummary] = useState<SummaryData | null>(null)
  const [summaryPrompt, setSummaryPrompt] = useState('')

  const [cards, setCards] = useState<FlashcardItem[]>([])
  const [cardIndex, setCardIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [flashcardsPrompt, setFlashcardsPrompt] = useState('')

  const [questions, setQuestions] = useState<QuizQuestion[]>([])
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const [submittedQuiz, setSubmittedQuiz] = useState(false)
  const [quizPrompt, setQuizPrompt] = useState('')

  // Chat direto com a IA
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([])
  const [chatInput, setChatInput] = useState('')
  const [sendingChat, setSendingChat] = useState(false)

  async function generateStudyTool(
    mode: 'resumo' | 'flashcards' | 'quiz',
    options?: {
      forceRefresh?: boolean
      customPrompt?: string
      appendCards?: boolean
      avoidPrevious?: boolean
    }
  ) {
    const {
      forceRefresh = false,
      customPrompt = '',
      appendCards = false,
      avoidPrevious = false,
    } = options || {}

    setActiveTab(mode)
    setErrorMsg(null)

    if (!forceRefresh && !customPrompt && !appendCards && !avoidPrevious) {
      if (mode === 'resumo' && summary) return
      if (mode === 'flashcards' && cards.length > 0) return
      if (mode === 'quiz' && questions.length > 0) return
    }

    setLoadingMode(mode)

    const avoidItems =
      avoidPrevious && mode === 'quiz'
        ? questions.map((q) => q.question)
        : avoidPrevious && mode === 'flashcards'
        ? cards.map((c) => c.front)
        : []

    try {
      const res = await fetch('/api/estudar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          materialId,
          mode,
          forceRefresh,
          customPrompt,
          avoidItems,
        }),
      })

      const data = await res.json()

      if (!res.ok) {
        setErrorMsg(data.error || 'Erro ao gerar conteúdo com IA.')
        setLoadingMode(null)
        return
      }

      if (mode === 'resumo') {
        setSummary(data.content)
        setSummaryPrompt('')
      } else if (mode === 'flashcards') {
        const newCards: FlashcardItem[] = data.content.cards || []
        if (appendCards && cards.length > 0) {
          const startIndex = cards.length
          setCards((prev) => [...prev, ...newCards])
          setCardIndex(startIndex)
        } else {
          setCards(newCards)
          setCardIndex(0)
        }
        setFlipped(false)
        setFlashcardsPrompt('')
      } else if (mode === 'quiz') {
        setQuestions(data.content.questions || [])
        setAnswers({})
        setSubmittedQuiz(false)
        setQuizPrompt('')
      }
    } catch {
      setErrorMsg('Falha de conexão ao tentar falar com a IA.')
    } finally {
      setLoadingMode(null)
    }
  }

  function handleSummaryFormatChange(format: 'topicos' | 'texto') {
    setSummaryFormat(format)
    if (format === 'texto' && summary && (!summary.fullText || summary.fullText.length === 0)) {
      generateStudyTool('resumo', { forceRefresh: true })
    }
  }

  async function handleSendChat(questionText?: string) {
    const textToSend = (questionText ?? chatInput).trim()
    if (!textToSend || sendingChat) return

    const updatedHistory: ChatMessage[] = [
      ...chatMessages,
      { role: 'user', content: textToSend },
    ]

    setChatMessages(updatedHistory)
    setChatInput('')
    setErrorMsg(null)
    setSendingChat(true)

    try {
      const res = await fetch('/api/estudar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          materialId,
          mode: 'chat',
          messages: updatedHistory,
        }),
      })

      const data = await res.json()

      if (!res.ok) {
        setErrorMsg(data.error || 'Erro ao responder sua pergunta.')
        setSendingChat(false)
        return
      }

      setChatMessages((prev) => [...prev, { role: 'assistant', content: data.reply }])
    } catch {
      setErrorMsg('Falha de conexão ao enviar pergunta.')
    } finally {
      setSendingChat(false)
    }
  }

  const score = questions.reduce(
    (acc, q, idx) => (answers[idx] === q.correctIndex ? acc + 1 : acc),
    0
  )

  const quickChatSuggestions = [
    'Explique os conceitos principais deste material em texto corrido e didático',
    'Quais pontos têm mais chance de cair na prova e por quê?',
    'Me dê exemplos práticos do dia a dia aplicando este conteúdo',
    'Crie 3 questões discursivas com gabarito comentado para eu treinar',
  ]

  return (
    <div className="space-y-6">
      {/* Barra de Ferramentas */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('pdf')}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
              activeTab === 'pdf'
                ? 'bg-[#3F4E3C] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Documento PDF
          </button>

          <button
            type="button"
            onClick={() => generateStudyTool('resumo')}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
              activeTab === 'resumo'
                ? 'bg-[#2563EB] text-white'
                : 'bg-blue-50 text-[#2563EB] hover:bg-blue-100'
            }`}
          >
            Resumo IA
          </button>

          <button
            type="button"
            onClick={() => generateStudyTool('flashcards')}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
              activeTab === 'flashcards'
                ? 'bg-[#2563EB] text-white'
                : 'bg-blue-50 text-[#2563EB] hover:bg-blue-100'
            }`}
          >
            Flashcards IA
          </button>

          <button
            type="button"
            onClick={() => generateStudyTool('quiz')}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
              activeTab === 'quiz'
                ? 'bg-[#2563EB] text-white'
                : 'bg-blue-50 text-[#2563EB] hover:bg-blue-100'
            }`}
          >
            Simulado (Quiz) IA
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('chat')
              setErrorMsg(null)
            }}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
              activeTab === 'chat'
                ? 'bg-[#3F4E3C] text-white'
                : 'bg-emerald-50 text-[#3F4E3C] hover:bg-emerald-100'
            }`}
          >
            Perguntar à IA
          </button>
        </div>

        {pdfUrl && (
          <a
            href={pdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            download={fileName}
            className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Baixar PDF ↓
          </a>
        )}
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {errorMsg}
        </div>
      )}

      {loadingMode && (
        <div className="rounded-2xl border border-blue-200 bg-white p-12 text-center shadow-sm">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-[#2563EB] border-t-transparent" />
          <p className="mt-4 text-base font-semibold text-slate-900">
            A IA está lendo o PDF e preparando o conteúdo...
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Aguarde alguns segundos enquanto o material é processado.
          </p>
        </div>
      )}

      {/* ABA 1: VISUALIZADOR PDF */}
      {!loadingMode && activeTab === 'pdf' && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {pdfUrl ? (
            <iframe
              src={pdfUrl}
              title={fileName}
              className="h-[75vh] w-full"
            />
          ) : (
            <div className="p-10 text-center text-sm text-slate-500">
              Não foi possível carregar a pré-visualização do PDF.
            </div>
          )}
        </div>
      )}

      {/* ABA 2: RESUMO IA */}
      {!loadingMode && activeTab === 'resumo' && summary && (
        <div className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              generateStudyTool('resumo', {
                forceRefresh: true,
                customPrompt:
                  summaryPrompt.trim() ||
                  'Gere um resumo maior, mais completo e aprofundado com mais detalhes.',
              })
            }}
            className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:flex-row"
          >
            <input
              type="text"
              value={summaryPrompt}
              onChange={(e) => setSummaryPrompt(e.target.value)}
              placeholder="Pedir ajuste no resumo (ex: Faça um resumo maior e mais detalhado...)"
              className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
            >
              {summaryPrompt.trim() ? 'Gerar com meu pedido' : 'Gerar Resumo Maior'}
            </button>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <span className="rounded-full bg-[#3F4E3C]/10 px-3 py-1 text-xs font-semibold text-[#3F4E3C]">
              Visão Geral
            </span>

            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => handleSummaryFormatChange('topicos')}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  summaryFormat === 'topicos'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Por Tópicos
              </button>
              <button
                type="button"
                onClick={() => handleSummaryFormatChange('texto')}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  summaryFormat === 'texto'
                    ? 'bg-white text-[#2563EB] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Texto Corrido
              </button>
            </div>
          </div>

          <p className="text-base leading-relaxed text-slate-700">
            {summary.overview}
          </p>

          {summaryFormat === 'topicos' ? (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-slate-900">Tópicos Principais</h2>
              {summary.topics?.map((topic, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-5 space-y-2"
                >
                  <h3 className="text-base font-bold text-[#3F4E3C]">{topic.title}</h3>
                  <p className="text-sm leading-relaxed text-slate-700">{topic.summary}</p>
                  {topic.keyPoints?.length > 0 && (
                    <ul className="mt-2 list-disc pl-5 space-y-1 text-xs text-slate-600">
                      {topic.keyPoints.map((kp, kIdx) => (
                        <li key={kIdx}>{kp}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/70 p-6">
              <h2 className="text-lg font-bold text-slate-900">Resumo em Texto Corrido</h2>
              <div className="space-y-4 text-base leading-relaxed text-slate-800">
                {(summary.fullText || []).map((paragraph, idx) => (
                  <p key={idx}>{paragraph}</p>
                ))}
              </div>
            </div>
          )}

          {summary.examTips?.length > 0 && (
            <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-5">
              <h3 className="text-sm font-bold uppercase tracking-wide text-[#2563EB]">
                Pontos de Atenção para Prova
              </h3>
              <ul className="mt-2 list-disc pl-5 space-y-1 text-sm text-slate-800">
                {summary.examTips.map((tip, idx) => (
                  <li key={idx}>{tip}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* ABA 3: FLASHCARDS IA */}
      {!loadingMode && activeTab === 'flashcards' && cards.length > 0 && (
        <div className="mx-auto max-w-2xl space-y-4">
          <div className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:flex-row">
            <input
              type="text"
              value={flashcardsPrompt}
              onChange={(e) => setFlashcardsPrompt(e.target.value)}
              placeholder="Opcional: tema específico para os novos cartões..."
              className="flex-1 rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
            />
            <button
              type="button"
              onClick={() =>
                generateStudyTool('flashcards', {
                  forceRefresh: true,
                  customPrompt: flashcardsPrompt.trim(),
                  appendCards: true,
                  avoidPrevious: true,
                })
              }
              className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
            >
              + Mais Flashcards
            </button>
          </div>

          <div className="flex items-center justify-between text-sm text-slate-600">
            <span>
              Cartão <strong>{cardIndex + 1}</strong> de <strong>{cards.length}</strong>
            </span>
            <span>Clique no cartão para virar</span>
          </div>

          <button
            type="button"
            onClick={() => setFlipped(!flipped)}
            className={`flex min-h-[260px] w-full flex-col items-center justify-center rounded-2xl border p-8 text-center shadow-sm transition-all ${
              flipped
                ? 'border-[#3F4E3C] bg-[#3F4E3C] text-white'
                : 'border-slate-200 bg-white text-slate-900 hover:border-[#2563EB]'
            }`}
          >
            <span
              className={`mb-3 rounded-full px-3 py-0.5 text-xs font-semibold uppercase tracking-wide ${
                flipped ? 'bg-white/20 text-white' : 'bg-blue-50 text-[#2563EB]'
              }`}
            >
              {flipped ? 'Resposta' : 'Pergunta'}
            </span>
            <p className="text-lg font-semibold leading-relaxed sm:text-xl">
              {flipped ? cards[cardIndex].back : cards[cardIndex].front}
            </p>
          </button>

          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={cardIndex === 0}
              onClick={() => {
                setCardIndex((prev) => prev - 1)
                setFlipped(false)
              }}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
            >
              ← Anterior
            </button>

            <button
              type="button"
              onClick={() => setFlipped(!flipped)}
              className="rounded-lg bg-slate-200 px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-300"
            >
              Virar Cartão
            </button>

            <button
              type="button"
              disabled={cardIndex === cards.length - 1}
              onClick={() => {
                setCardIndex((prev) => prev + 1)
                setFlipped(false)
              }}
              className="rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-40"
            >
              Próximo →
            </button>
          </div>
        </div>
      )}

      {/* ABA 4: QUIZ IA */}
      {!loadingMode && activeTab === 'quiz' && questions.length > 0 && (
        <div className="space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              generateStudyTool('quiz', {
                forceRefresh: true,
                customPrompt: quizPrompt.trim(),
                avoidPrevious: true,
              })
            }}
            className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:flex-row"
          >
            <input
              type="text"
              value={quizPrompt}
              onChange={(e) => setQuizPrompt(e.target.value)}
              placeholder="Opcional: ex. Gere questões mais difíceis ou foque em outro tópico..."
              className="flex-1 rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-lg bg-[#3F4E3C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2F3B2D]"
            >
              Gerar Outras Perguntas
            </button>
          </form>

          {submittedQuiz && (
            <div className="rounded-2xl border border-[#3F4E3C] bg-[#3F4E3C] p-6 text-white shadow-sm">
              <p className="text-sm uppercase tracking-wide text-white/80">Resultado do Simulado</p>
              <p className="mt-1 text-3xl font-extrabold">
                Você acertou {score} de {questions.length} questões!
              </p>
            </div>
          )}

          {questions.map((q, qIdx) => (
            <div
              key={qIdx}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-3"
            >
              <p className="text-base font-bold text-slate-900">
                {qIdx + 1}. {q.question}
              </p>

              <div className="space-y-2">
                {q.options.map((opt, oIdx) => {
                  const isSelected = answers[qIdx] === oIdx
                  const isCorrect = q.correctIndex === oIdx

                  let style = 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                  if (submittedQuiz) {
                    if (isCorrect) {
                      style = 'border-emerald-500 bg-emerald-50 text-emerald-900 font-semibold'
                    } else if (isSelected && !isCorrect) {
                      style = 'border-red-400 bg-red-50 text-red-900'
                    }
                  } else if (isSelected) {
                    style = 'border-[#2563EB] bg-blue-50 text-[#2563EB] font-semibold'
                  }

                  return (
                    <button
                      key={oIdx}
                      type="button"
                      disabled={submittedQuiz}
                      onClick={() => setAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))}
                      className={`w-full rounded-xl border p-3.5 text-left text-sm transition-colors ${style}`}
                    >
                      {opt}
                    </button>
                  )
                })}
              </div>

              {submittedQuiz && (
                <div className="rounded-lg bg-slate-100 p-3 text-xs text-slate-700">
                  <strong>Explicação:</strong> {q.explanation}
                </div>
              )}
            </div>
          ))}

          {!submittedQuiz ? (
            <button
              type="button"
              disabled={Object.keys(answers).length < questions.length}
              onClick={() => setSubmittedQuiz(true)}
              className="w-full rounded-xl bg-[#2563EB] py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#1D4ED8] disabled:opacity-50"
            >
              Corrigir Simulado
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setAnswers({})
                setSubmittedQuiz(false)
              }}
              className="w-full rounded-xl border border-[#3F4E3C] py-3 text-sm font-semibold text-[#3F4E3C] hover:bg-[#3F4E3C] hover:text-white transition-colors"
            >
              Refazer Este Simulado
            </button>
          )}
        </div>
      )}

      {/* ABA 5: CHAT DIRETO COM A IA */}
      {!loadingMode && activeTab === 'chat' && (
        <div className="flex flex-col rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 p-4 sm:px-6">
            <h2 className="text-base font-bold text-slate-900">Tutor IA do Material</h2>
            <p className="text-xs text-slate-500">
              Tire dúvidas diretas sobre o PDF ou peça explicações extras, exemplos e exercícios.
            </p>
          </div>

          <div className="min-h-[340px] max-h-[60vh] overflow-y-auto p-4 sm:p-6 space-y-4 bg-slate-50/50">
            {chatMessages.length === 0 ? (
              <div className="space-y-4 py-6 text-center">
                <p className="text-sm font-medium text-slate-700">
                  O que você gostaria de perguntar sobre este PDF?
                </p>
                <div className="mx-auto flex max-w-2xl flex-wrap justify-center gap-2">
                  {quickChatSuggestions.map((suggestion, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleSendChat(suggestion)}
                      className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:border-[#2563EB] hover:text-[#2563EB] transition-colors"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              chatMessages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-[#2563EB] text-white whitespace-pre-wrap'
                        : 'border border-slate-200 bg-white shadow-sm'
                    }`}
                  >
                    {msg.role === 'user' ? (
                      msg.content
                    ) : (
                      <FormattedChatText content={msg.content} />
                    )}
                  </div>
                </div>
              ))
            )}

            {sendingChat && (
              <div className="flex justify-start">
                <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs font-medium text-slate-500 shadow-sm">
                  Analisando o PDF e escrevendo resposta...
                </div>
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              handleSendChat()
            }}
            className="flex gap-2 border-t border-slate-200 bg-white p-3 sm:p-4 rounded-b-2xl"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              disabled={sendingChat}
              placeholder="Digite sua pergunta ou pedido sobre o material..."
              className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm focus:border-[#2563EB] focus:outline-none disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={sendingChat || !chatInput.trim()}
              className="rounded-xl bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50"
            >
              Enviar
            </button>
          </form>
        </div>
      )}
    </div>
  )
}