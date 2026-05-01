import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '@/integrations/supabase/client'
import { useAuth } from '@/contexts/AuthContext'

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY

const ENDPOINT = `${SUPABASE_URL}/functions/v1/claude-bridge`

export type BridgeAction =
  | 'post_creative'
  | 'generate_creative'
  | 'launch_ad'
  | 'chat_message'

export type BridgeScope = 'criativos' | 'trafego' | 'trafego_creative'

/**
 * Resolve client_id ativo: super admin usa selectedClientId no localStorage
 * (padrao "visualizar como cliente"); cliente usa o proprio profile.id.
 */
function resolveClientId(profileId: string | null, isSuperAdmin: boolean): string | null {
  if (isSuperAdmin) {
    const selected = typeof window !== 'undefined' ? localStorage.getItem('selectedClientId') : null
    return selected || null
  }
  return profileId
}

async function getAccessToken(): Promise<string | null> {
  // OK chamar getSession() aqui pq e on-demand, fora do mount do AuthContext
  // (CLAUDE.md autoriza esse padrao em hooks que so chamam ao enviar request).
  const { data } = await supabase.auth.getSession()
  return data.session?.access_token ?? null
}

interface OneShotInput {
  action: Exclude<BridgeAction, 'chat_message'>
  scope: BridgeScope
  payload: Record<string, unknown>
}

interface OneShotResult {
  job_id: string
  status: 'queued' | 'running' | 'success' | 'error' | 'timeout'
}

export function useClaudeBridgeOneShot() {
  const { clientProfile, isSuperAdmin } = useAuth()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const dispatch = useCallback(
    async (input: OneShotInput): Promise<OneShotResult> => {
      setLoading(true)
      setError(null)
      try {
        const clientId = resolveClientId(clientProfile?.id ?? null, isSuperAdmin)
        if (!clientId) throw new Error('client_id nao resolvido')
        const token = await getAccessToken()
        if (!token) throw new Error('Sessao nao encontrada')

        const res = await fetch(ENDPOINT, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
            'apikey': SUPABASE_ANON_KEY,
          },
          body: JSON.stringify({
            action: input.action,
            scope: input.scope,
            client_id: clientId,
            payload: input.payload,
          }),
        })

        const json = await res.json().catch(() => ({}))
        if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`)
        return json as OneShotResult
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'erro desconhecido'
        setError(msg)
        throw e
      } finally {
        setLoading(false)
      }
    },
    [clientProfile?.id, isSuperAdmin],
  )

  return { dispatch, loading, error }
}

export interface ChatChunk {
  type: 'text' | 'tool_use' | 'result' | 'error' | 'raw' | 'message'
  delta?: string
  result?: string
  session_id?: string
  name?: string
  input?: unknown
  error?: string
  line?: string
  [k: string]: unknown
}

export interface UseClaudeChatStreamOptions {
  scope: 'criativos' | 'trafego'
  onChunk?: (chunk: ChatChunk) => void
}

/**
 * Chat com streaming SSE via Edge Function → FastAPI no VPS.
 *
 * Uso tipico:
 *   const { send, isStreaming, lastResult } = useClaudeChatStream({ scope: 'trafego' })
 *   await send('qual o ROAS dos ultimos 7 dias?')
 */
export function useClaudeChatStream(opts: UseClaudeChatStreamOptions) {
  const { clientProfile, isSuperAdmin } = useAuth()
  const [isStreaming, setIsStreaming] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [lastResult, setLastResult] = useState<string | null>(null)
  const [sessionId, setSessionId] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => () => abortRef.current?.abort(), [])

  const send = useCallback(
    async (message: string) => {
      setError(null)
      setIsStreaming(true)
      setLastResult(null)
      const ctrl = new AbortController()
      abortRef.current = ctrl
      try {
        const clientId = resolveClientId(clientProfile?.id ?? null, isSuperAdmin)
        if (!clientId) throw new Error('client_id nao resolvido')
        const token = await getAccessToken()
        if (!token) throw new Error('Sessao nao encontrada')

        const res = await fetch(ENDPOINT, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
            'apikey': SUPABASE_ANON_KEY,
          },
          body: JSON.stringify({
            action: 'chat_message',
            scope: opts.scope,
            client_id: clientId,
            message,
            session_id: sessionId,
          }),
          signal: ctrl.signal,
        })

        if (!res.ok || !res.body) {
          const errBody = await res.text().catch(() => '')
          throw new Error(`HTTP ${res.status} ${errBody}`)
        }

        const reader = res.body.getReader()
        const decoder = new TextDecoder()
        let buffer = ''

        while (true) {
          const { value, done } = await reader.read()
          if (done) break
          buffer += decoder.decode(value, { stream: true })
          let sepIdx: number
          while ((sepIdx = buffer.indexOf('\n\n')) !== -1) {
            const rawEvent = buffer.slice(0, sepIdx)
            buffer = buffer.slice(sepIdx + 2)
            const dataLine = rawEvent.split('\n').find(l => l.startsWith('data: '))
            if (!dataLine) continue
            try {
              const chunk = JSON.parse(dataLine.slice(6)) as ChatChunk
              opts.onChunk?.(chunk)
              if (chunk.type === 'result') {
                if (typeof chunk.result === 'string') setLastResult(chunk.result)
                if (typeof chunk.session_id === 'string') setSessionId(chunk.session_id)
              }
              if (chunk.type === 'error' && chunk.error) setError(chunk.error)
            } catch {
              /* chunk malformed — ignora */
            }
          }
        }
      } catch (e) {
        if ((e as Error).name === 'AbortError') return
        const msg = e instanceof Error ? e.message : 'erro desconhecido'
        setError(msg)
      } finally {
        setIsStreaming(false)
      }
    },
    [opts, clientProfile?.id, isSuperAdmin, sessionId],
  )

  const cancel = useCallback(() => {
    abortRef.current?.abort()
    setIsStreaming(false)
  }, [])

  return { send, cancel, isStreaming, error, lastResult, sessionId }
}
