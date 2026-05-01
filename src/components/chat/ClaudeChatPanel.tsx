import { useEffect, useRef, useState } from 'react'
import { Bot, Loader2, Send, Sparkles, X } from 'lucide-react'
import { useClaudeChatStream, type ChatChunk } from '@/hooks/useClaudeBridge'
import { useUserRole } from '@/hooks/useUserRole'

interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  tools?: { name: string; status: 'running' | 'done' }[]
}

interface ClaudeChatPanelProps {
  open: boolean
  onClose: () => void
  scope: 'criativos' | 'trafego'
}

const SUGGESTIONS: Record<'criativos' | 'trafego', string[]> = {
  criativos: [
    'Faz um carrossel sobre meu novo produto',
    'Cria um post explicando os diferenciais da marca',
    'Gera 3 variacoes de copy pro lancamento',
  ],
  trafego: [
    'Qual o CPL medio dos ultimos 7 dias?',
    'Qual campanha tem o melhor ROAS este mes?',
    'Comparar custo por conversa entre as campanhas ativas',
  ],
}

const HEADERS: Record<'criativos' | 'trafego', { title: string; subtitle: string }> = {
  criativos: {
    title: 'Criar criativo com IA',
    subtitle: 'Pede o que quiser — vai aparecer em revisao no Kanban',
  },
  trafego: {
    title: 'Inteligencia de trafego',
    subtitle: 'Pergunte sobre suas campanhas (modo somente leitura)',
  },
}

export default function ClaudeChatPanel({ open, onClose, scope }: ClaudeChatPanelProps) {
  const role = useUserRole()
  const [messages, setMessages] = useState<Message[]>([])
  const [draft, setDraft] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)
  const currentAssistantRef = useRef<string | null>(null)

  const { send, cancel, isStreaming, error } = useClaudeChatStream({
    scope,
    onChunk: (chunk: ChatChunk) => {
      const id = currentAssistantRef.current
      if (!id) return
      setMessages(prev => prev.map(m => {
        if (m.id !== id) return m
        if (chunk.type === 'text' && chunk.delta) {
          return { ...m, content: m.content + chunk.delta }
        }
        if (chunk.type === 'tool_use' && chunk.name) {
          return { ...m, tools: [...(m.tools || []), { name: chunk.name, status: 'running' }] }
        }
        if (chunk.type === 'result' && typeof chunk.result === 'string' && !m.content) {
          return { ...m, content: chunk.result }
        }
        return m
      }))
    },
  })

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [open, messages, isStreaming])

  if (!open) return null
  // Render condicional — chat so para admin/super_admin
  if (role !== 'admin' && role !== 'super_admin') return null

  const header = HEADERS[scope]
  const suggestions = SUGGESTIONS[scope]

  const handleSend = async (text?: string) => {
    const msg = (text ?? draft).trim()
    if (!msg || isStreaming) return
    const userId = `u-${Date.now()}`
    const assistantId = `a-${Date.now()}`
    currentAssistantRef.current = assistantId
    setMessages(prev => [
      ...prev,
      { id: userId, role: 'user', content: msg },
      { id: assistantId, role: 'assistant', content: '' },
    ])
    setDraft('')
    await send(msg)
  }

  return (
    <div className="fixed bottom-6 right-6 z-40 w-[min(440px,calc(100vw-3rem))] max-h-[85vh] flex flex-col rounded-2xl border border-theme surface-card shadow-2xl overflow-hidden">
      {/* Header */}
      <header
        className="flex items-center justify-between px-4 py-3 border-b border-theme"
        style={{ background: 'color-mix(in srgb, var(--accent-cyan) 10%, transparent)' }}
      >
        <div className="flex items-center gap-2.5">
          <div
            className="w-8 h-8 rounded-full flex items-center justify-center"
            style={{ background: 'color-mix(in srgb, var(--accent-cyan) 20%, transparent)' }}
          >
            <Sparkles size={16} style={{ color: 'var(--accent-cyan)' }} />
          </div>
          <div>
            <p className="text-sm font-semibold text-theme-primary leading-tight">{header.title}</p>
            <p className="text-[10px] text-theme-tertiary">{header.subtitle}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-theme-tertiary hover:text-theme-primary hover:bg-white/5 transition"
          aria-label="Fechar chat"
        >
          <X size={16} />
        </button>
      </header>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-3 space-y-3 min-h-[300px]">
        {messages.length === 0 && (
          <div className="space-y-3">
            <div className="flex items-start gap-2.5 text-sm text-theme-secondary">
              <Bot size={16} style={{ color: 'var(--accent-cyan)' }} className="mt-0.5 flex-shrink-0" />
              <div>Comece a conversa ou escolha uma sugestao abaixo.</div>
            </div>
            <div className="flex flex-col gap-1.5">
              {suggestions.map(s => (
                <button
                  key={s}
                  onClick={() => handleSend(s)}
                  className="text-left text-xs px-3 py-2 rounded-lg border border-theme text-theme-secondary hover:text-theme-primary hover:bg-white/5 transition"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map(m => (
          <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${
                m.role === 'user'
                  ? 'bg-cyan-500/15 text-theme-primary'
                  : 'bg-white/5 text-theme-primary border border-theme'
              }`}
            >
              {m.tools && m.tools.length > 0 && (
                <div className="flex flex-wrap gap-1 mb-2">
                  {m.tools.map((t, i) => (
                    <span
                      key={i}
                      className="text-[10px] px-2 py-0.5 rounded-full"
                      style={{
                        background: 'color-mix(in srgb, var(--accent-cyan) 15%, transparent)',
                        color: 'var(--accent-cyan)',
                      }}
                    >
                      {t.status === 'running' ? '🔄' : '✓'} {t.name}
                    </span>
                  ))}
                </div>
              )}
              <div className="whitespace-pre-wrap break-words">
                {m.content || (m.role === 'assistant' && isStreaming ? (
                  <Loader2 className="h-3 w-3 animate-spin inline" />
                ) : null)}
              </div>
            </div>
          </div>
        ))}

        {error && (
          <div className="rounded-lg bg-red-500/10 border border-red-500/20 px-3 py-2 text-xs text-red-400">
            Erro: {error}
          </div>
        )}
      </div>

      {/* Composer */}
      <div className="border-t border-theme p-3 space-y-2">
        <textarea
          value={draft}
          onChange={e => setDraft(e.target.value)}
          placeholder={scope === 'trafego' ? 'Pergunta sobre trafego...' : 'O que quer criar?'}
          rows={2}
          className="w-full text-sm bg-transparent border border-theme rounded-lg px-3 py-2 resize-none focus:outline-none focus:border-cyan-500/50 text-theme-primary placeholder:text-theme-tertiary"
          onKeyDown={e => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              handleSend()
            }
          }}
        />
        <div className="flex gap-2">
          <button
            onClick={() => handleSend()}
            disabled={!draft.trim() || isStreaming}
            className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-white disabled:opacity-50 disabled:cursor-not-allowed transition"
            style={{
              background: 'linear-gradient(135deg, var(--accent-cyan), var(--accent-purple, #8b5cf6))',
            }}
          >
            {isStreaming ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
            {isStreaming ? 'Pensando...' : 'Enviar'}
          </button>
          {isStreaming && (
            <button
              onClick={cancel}
              className="px-3 py-2 rounded-lg text-sm border border-theme text-theme-secondary hover:text-theme-primary hover:bg-white/5"
            >
              Parar
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
