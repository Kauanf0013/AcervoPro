'use client'

import { useState } from 'react'
import { MindMapViewer } from '@/components/MindMapViewer'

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
  const [summaryFormat, setSummaryFormat] = useState<'mapa' | 'topicos' | 'texto'>('mapa')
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

  const temaCentral = fileName.startsWith('http')
    ? 'Mapa Mental do Material'
    : fileName.replace(/\.pdf$/i, '')

  async function generateStudyTool(
    mode: 'resumo' | 'flashcards' | 'quiz',
    options?: {
      forceRefresh?: boolean
      customPrompt?: string
      appendCards?: boolean
      avoidPrevious?: boolean
      preferredSummaryFormat?: 'mapa' | 'topicos' | 'texto'
    }
  ) {
    const {
      forceRefresh = false,
      customPrompt = '',
      appendCards = false,
      avoidPrevious = false,
      preferredSummaryFormat,
    } = options || {}

    setActiveTab(mode)
    if (mode === 'resumo' && preferredSummaryFormat) {
      setSummaryFormat(preferredSummaryFormat)
    }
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

  function handleSummaryFormatChange(format: 'mapa' | 'topicos' | 'texto') {
    setSummaryFormat(format)
    if (format === 'texto' && summary && (!summary.fullText || summary.fullText.length === 0)) {
      generateStudyTool('resumo', { forceRefresh: true, preferredSummaryFormat: 'texto' })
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
            Documento / Material
          </button>

          <button
            type="button"
            onClick={() => generateStudyTool('resumo', { preferredSummaryFormat: 'mapa' })}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
              activeTab === 'resumo' && summaryFormat === 'mapa'
                ? 'bg-indigo-600 text-white'
                : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
            }`}
          >
            Mapa Mental IA
          </button>

          <button
            type="button"
            onClick={() => generateStudyTool('resumo', { preferredSummaryFormat: 'topicos' })}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
              activeTab === 'resumo' && summaryFormat !== 'mapa'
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
            Quiz / Simulado IA
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('chat')}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
              activeTab === 'chat'
                ? 'bg-[#3F4E3C] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Chat Tutor IA
          </button>
        </div>

        {pdfUrl && (
          <a
            href={pdfUrl}
            target="_blank"
            rel="noreferrer"
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-600"
          >
            Abrir em nova aba ↗
          </a>
        )}
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-700">
          {errorMsg}
        </div>
      )}

      {loadingMode && (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-sm">
          <div className="h-9 w-9 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent" />
          <p className="mt-4 text-sm font-semibold text-slate-800">
            Analisando o material e montando seu estudo com Inteligência Artificial...
          </p>
        </div>
      )}

      {/* ABA 1: VISUALIZADOR DO DOCUMENTO / LINK */}
      {!loadingMode && activeTab === 'pdf' && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {pdfUrl ? (
            <iframe
              src={pdfUrl}
              title={fileName}
              className="h-[78vh] w-full border-0"
              allow="autoplay; encrypted-media"
              allowFullScreen
            />
          ) : (
            <div className="p-10 text-center text-sm text-slate-500">
              Visualização direta indisponível para este arquivo. Utilize as abas de Inteligência Artificial acima para estudar.
            </div>
          )}
        </div>
      )}

      {/* ABA 2: MAPA MENTAL E RESUMO IA */}
      {!loadingMode && activeTab === 'resumo' && summary && (
        <div className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="inline-flex rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => handleSummaryFormatChange('mapa')}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                  summaryFormat === 'mapa'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Mapa Mental
              </button>
              <button
                type="button"
                onClick={() => handleSummaryFormatChange('topicos')}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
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
                className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                  summaryFormat === 'texto'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Texto Corrido
              </button>
            </div>

            <button
              type="button"
              onClick={() => generateStudyTool('resumo', { forceRefresh: true })}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Regerar
            </button>
          </div>

          {/* Formato: MAPA MENTAL */}
          {summaryFormat === 'mapa' && (
            <MindMapViewer
              centralTitle={temaCentral}
              overview={summary.overview}
              topics={summary.topics || []}
            />
          )}

          {/* Formato: TÓPICOS */}
          {summaryFormat === 'topicos' && (
            <div className="space-y-6">
              <div className="rounded-xl bg-slate-50 p-4">
                <h3 className="text-sm font-bold uppercase tracking-wider text-indigo-600">
                  Visão Geral
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-700">{summary.overview}</p>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {(summary.topics || []).map((t, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                  >
                    <h4 className="font-bold text-slate-900">{t.title}</h4>
                    <p className="mt-1 text-sm text-slate-600">{t.summary}</p>
                    <ul className="mt-3 space-y-1.5">
                      {(t.keyPoints || []).map((pt, i) => (
                        <li key={i} className="flex items-start gap-2 text-xs text-slate-700">
                          <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-600" />
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Formato: TEXTO CORRIDO */}
          {summaryFormat === 'texto' && (
            <div className="space-y-4 text-sm leading-relaxed text-slate-800">
              <p className="font-medium text-slate-900">{summary.overview}</p>
              {(summary.fullText || []).map((paragrafo, idx) => (
                <p key={idx}>{paragrafo}</p>
              ))}
            </div>
          )}

          {/* Dicas de Prova */}
          {summary.examTips && summary.examTips.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-amber-800">
                Pontos importantes para prova
              </h4>
              <ul className="mt-2 space-y-1 text-xs text-amber-900">
                {summary.examTips.map((tip, i) => (
                  <li key={i}>• {tip}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Pedir foco específico no mapa/resumo */}
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (summaryPrompt.trim()) {
                generateStudyTool('resumo', { customPrompt: summaryPrompt })
              }
            }}
            className="flex gap-2 border-t border-slate-100 pt-4"
          >
            <input
              type="text"
              value={summaryPrompt}
              onChange={(e) => setSummaryPrompt(e.target.value)}
              placeholder="Pedir mapa mental ou resumo focado em um capítulo/página específica..."
              className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
            />
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Adaptar
            </button>
          </form>
        </div>
      )}

      {/* ABA 3: FLASHCARDS */}
      {!loadingMode && activeTab === 'flashcards' && cards.length > 0 && (
        <div className="mx-auto max-w-2xl space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>
              Cartão {cardIndex + 1} de {cards.length}
            </span>
            <button
              type="button"
              onClick={() =>
                generateStudyTool('flashcards', { appendCards: true, avoidPrevious: true })
              }
              className="text-indigo-600 hover:underline"
            >
              + Gerar mais cartões
            </button>
          </div>

          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            className="flex min-h-[220px] w-full flex-col items-center justify-center rounded-2xl border-2 border-indigo-200 bg-slate-50 p-8 text-center transition hover:border-indigo-400"
          >
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
              {flipped ? 'Resposta (Clique para voltar)' : 'Pergunta (Clique para virar)'}
            </span>
            <p className="mt-4 text-lg font-bold text-slate-900">
              {flipped ? cards[cardIndex]?.back : cards[cardIndex]?.front}
            </p>
          </button>

          <div className="flex items-center justify-between">
            <button
              type="button"
              disabled={cardIndex === 0}
              onClick={() => {
                setCardIndex((i) => i - 1)
                setFlipped(false)
              }}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-40"
            >
              ← Anterior
            </button>
            <button
              type="button"
              disabled={cardIndex === cards.length - 1}
              onClick={() => {
                setCardIndex((i) => i + 1)
                setFlipped(false)
              }}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
            >
              Próximo →
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (flashcardsPrompt.trim()) {
                generateStudyTool('flashcards', { customPrompt: flashcardsPrompt })
              }
            }}
            className="flex gap-2 border-t border-slate-100 pt-4"
          >
            <input
              type="text"
              value={flashcardsPrompt}
              onChange={(e) => setFlashcardsPrompt(e.target.value)}
              placeholder="Criar flashcards sobre um tema ou página..."
              className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
            />
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white"
            >
              Gerar
            </button>
          </form>
        </div>
      )}

      {/* ABA 4: QUIZ / SIMULADO */}
      {!loadingMode && activeTab === 'quiz' && questions.length > 0 && (
        <div className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg font-bold text-slate-900">Simulado Rápido</h3>
            <button
              type="button"
              onClick={() => generateStudyTool('quiz', { avoidPrevious: true })}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-indigo-600 hover:bg-indigo-50"
            >
              Gerar novas questões
            </button>
          </div>

          {submittedQuiz && (
            <div className="rounded-xl bg-indigo-50 p-4 text-sm font-bold text-indigo-800">
              Você acertou {score} de {questions.length} questões!
            </div>
          )}

          <div className="space-y-6">
            {questions.map((q, qIdx) => (
              <div key={qIdx} className="space-y-2.5 border-b border-slate-100 pb-5">
                <p className="font-bold text-slate-900">
                  {qIdx + 1}. {q.question}
                </p>
                <div className="space-y-2">
                  {q.options.map((opt, optIdx) => {
                    const selected = answers[qIdx] === optIdx
                    const isCorrect = q.correctIndex === optIdx
                    let style = 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'

                    if (submittedQuiz) {
                      if (isCorrect) style = 'border-emerald-500 bg-emerald-50 text-emerald-900 font-semibold'
                      else if (selected) style = 'border-red-400 bg-red-50 text-red-800'
                    } else if (selected) {
                      style = 'border-indigo-500 bg-indigo-50 text-indigo-900 font-semibold'
                    }

                    return (
                      <button
                        key={optIdx}
                        type="button"
                        disabled={submittedQuiz}
                        onClick={() => setAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))}
                        className={`w-full rounded-xl border px-4 py-2.5 text-left text-sm transition ${style}`}
                      >
                        {opt}
                      </button>
                    )
                  })}
                </div>
                {submittedQuiz && (
                  <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
                    <strong>Comentário:</strong> {q.explanation}
                  </p>
                )}
              </div>
            ))}
          </div>

          {!submittedQuiz && (
            <button
              type="button"
              onClick={() => setSubmittedQuiz(true)}
              className="rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-indigo-700"
            >
              Corrigir Simulado
            </button>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (quizPrompt.trim()) {
                generateStudyTool('quiz', { customPrompt: quizPrompt })
              }
            }}
            className="flex gap-2 border-t border-slate-100 pt-4"
          >
            <input
              type="text"
              value={quizPrompt}
              onChange={(e) => setQuizPrompt(e.target.value)}
              placeholder="Pedir questões sobre um assunto ou página específica..."
              className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
            />
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white"
            >
              Criar
            </button>
          </form>
        </div>
      )}

      {/* ABA 5: CHAT COM O TUTOR IA */}
      {!loadingMode && activeTab === 'chat' && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          {chatMessages.length === 0 && (
            <div className="space-y-3">
              <p className="text-sm font-semibold text-slate-700">
                Pergunte qualquer coisa sobre o material (inclusive páginas específicas, como &ldquo;o que diz na página 20?&rdquo;):
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {quickChatSuggestions.map((sug, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => handleSendChat(sug)}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-left text-xs font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50"
                  >
                    {sug}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="max-h-[55vh] space-y-3 overflow-y-auto pr-1">
            {chatMessages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                    msg.role === 'user'
                      ? 'bg-[#2563EB] text-sm text-white'
                      : 'border border-slate-200 bg-slate-50'
                  }`}
                >
                  {msg.role === 'user' ? msg.content : <FormattedChatText content={msg.content} />}
                </div>
              </div>
            ))}
            {sendingChat && (
              <p className="text-xs font-medium text-slate-500">Consultando o material...</p>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              handleSendChat()
            }}
            className="flex gap-2 border-t border-slate-100 pt-4"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Digite sua dúvida ou pergunte sobre uma página..."
              className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm outline-none focus:border-indigo-500"
            />
            <button
              type="submit"
              disabled={sendingChat}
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