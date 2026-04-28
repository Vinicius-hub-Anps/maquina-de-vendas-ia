import { useMemo } from 'react'
import { Trophy, MessageCircle, ShoppingCart, Users, MousePointerClick, Heart } from 'lucide-react'
import Tooltip from '@/components/Tooltip'
import type { CreativePerformance } from '@/types'
import { fmt, fmtNum } from '@/types/traffic'

type ResultKey = 'messagingReplies' | 'purchases' | 'leads' | 'linkClicks' | 'engagement'

const RESULT_CONFIG: Record<ResultKey, {
  label: string
  resultLabel: string
  shortLabel: string
  costLabel: string
  Icon: typeof MessageCircle
  colorVar: string
  hint: string
}> = {
  messagingReplies: {
    label: 'Conversas no WhatsApp',
    resultLabel: 'conversa',
    shortLabel: 'Conversas',
    costLabel: 'Custo/conversa',
    Icon: MessageCircle,
    colorVar: '--accent-green',
    hint: 'Top criativos que mais iniciaram conversas no WhatsApp.',
  },
  purchases: {
    label: 'Vendas',
    resultLabel: 'venda',
    shortLabel: 'Vendas',
    costLabel: 'Custo/venda',
    Icon: ShoppingCart,
    colorVar: '--accent-green',
    hint: 'Top criativos que mais geraram vendas (purchases).',
  },
  leads: {
    label: 'Leads',
    resultLabel: 'lead',
    shortLabel: 'Leads',
    costLabel: 'Custo/lead',
    Icon: Users,
    colorVar: '--accent-green',
    hint: 'Top criativos que mais geraram leads (formulários e outros).',
  },
  linkClicks: {
    label: 'Cliques',
    resultLabel: 'clique',
    shortLabel: 'Cliques',
    costLabel: 'CPC',
    Icon: MousePointerClick,
    colorVar: '--accent-cyan',
    hint: 'Top criativos por cliques no link.',
  },
  engagement: {
    label: 'Engajamento',
    resultLabel: 'interação',
    shortLabel: 'Interações',
    costLabel: 'Custo/interação',
    Icon: Heart,
    colorVar: '--accent-purple',
    hint: 'Top criativos por engajamento (curtidas + comentários + saves).',
  },
}

function pickPrimaryResult(creatives: CreativePerformance[], focuses?: string[]): ResultKey {
  // 1) Foco explicito do cliente (super admin)
  if (focuses?.includes('whatsapp_leads')) return 'messagingReplies'
  if (focuses?.includes('sales')) return 'purchases'
  if (focuses?.includes('web_leads')) return 'leads'
  if (focuses?.includes('traffic')) return 'linkClicks'
  if (focuses?.includes('engagement')) return 'engagement'

  // 2) Fallback: maior volume agregado nos criativos do periodo
  const totals = {
    messagingReplies: creatives.reduce((s, c) => s + (c.messagingReplies || 0), 0),
    purchases: creatives.reduce((s, c) => s + (c.purchases || 0), 0),
    leads: creatives.reduce((s, c) => s + (c.leads || 0), 0),
    linkClicks: creatives.reduce((s, c) => s + (c.linkClicks || 0), 0),
    engagement: creatives.reduce((s, c) => s + (c.engagement || 0), 0),
  }
  // Vendas e WhatsApp tem prioridade quando ha algum sinal — sao os resultados de maior valor.
  if (totals.purchases > 0) return 'purchases'
  if (totals.messagingReplies > 0) return 'messagingReplies'
  if (totals.leads > 0) return 'leads'
  if (totals.linkClicks > 0) return 'linkClicks'
  return 'engagement'
}

interface Props {
  creatives: CreativePerformance[]
  focuses?: string[]
  limit?: number
}

export default function TopCreativesByResult({ creatives, focuses, limit = 6 }: Props) {
  const primary = useMemo(() => pickPrimaryResult(creatives, focuses), [creatives, focuses])
  const cfg = RESULT_CONFIG[primary]

  const top = useMemo(() => {
    return [...creatives]
      .filter(c => (c[primary] as number) > 0)
      .sort((a, b) => (b[primary] as number) - (a[primary] as number))
      .slice(0, limit)
  }, [creatives, primary, limit])

  if (creatives.length === 0) return null

  if (top.length === 0) {
    return (
      <div className="rounded-2xl border border-theme surface-card p-6">
        <div className="flex items-center gap-2 mb-3">
          <Trophy size={16} style={{ color: `var(${cfg.colorVar})` }} />
          <h2 className="text-base font-bold text-theme-primary tracking-tight">Top criativos por resultado</h2>
        </div>
        <p className="text-xs text-theme-muted">
          Nenhum criativo gerou {cfg.resultLabel}s no período. Tente ampliar o intervalo de datas
          ou aguardar o próximo sync (criativos são sincronizados pela edge function diariamente).
        </p>
      </div>
    )
  }

  const Icon = cfg.Icon
  const totalResults = top.reduce((s, c) => s + ((c[primary] as number) || 0), 0)
  const totalSpend = top.reduce((s, c) => s + c.spend, 0)
  const avgCost = totalResults > 0 ? totalSpend / totalResults : 0

  const isVideo = (url: string) => /\.(mp4|webm|mov)(\?|$)/i.test(url)
  const Thumb = ({ url, name }: { url: string | null; name: string }) => {
    if (!url) {
      return (
        <div className="w-12 h-12 rounded-lg flex-shrink-0 flex items-center justify-center"
          style={{ backgroundColor: `color-mix(in srgb, var(${cfg.colorVar}) 8%, transparent)` }}>
          <Icon size={16} style={{ color: `var(${cfg.colorVar})` }} />
        </div>
      )
    }
    if (isVideo(url)) {
      return (
        <video src={url} muted loop playsInline preload="metadata"
          className="w-12 h-12 rounded-lg object-cover flex-shrink-0"
          onMouseEnter={e => (e.target as HTMLVideoElement).play()}
          onMouseLeave={e => { const v = e.target as HTMLVideoElement; v.pause(); v.currentTime = 0 }}
        />
      )
    }
    return (
      <img src={url} alt={name} loading="lazy"
        className="w-12 h-12 rounded-lg object-cover flex-shrink-0"
        onError={e => { (e.target as HTMLImageElement).style.display = 'none' }}
      />
    )
  }

  return (
    <div className="rounded-2xl border border-theme surface-card p-6 relative overflow-hidden">
      <div className="absolute top-0 left-0 right-0 h-px"
        style={{ background: `linear-gradient(90deg, transparent, color-mix(in srgb, var(${cfg.colorVar}) 18%, transparent), transparent)` }} />

      {/* Header */}
      <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
        <div className="flex items-center gap-2">
          <Trophy size={16} style={{ color: `var(${cfg.colorVar})` }} />
          <h2 className="text-base font-bold text-theme-primary tracking-tight">
            Top criativos · {cfg.label}
          </h2>
          <Tooltip content={cfg.hint}>
            <span className="text-[11px] text-theme-muted cursor-help">?</span>
          </Tooltip>
        </div>
        <div className="flex items-center gap-4 text-[11px]">
          <div className="text-theme-muted">
            <span className="font-data font-semibold text-theme-secondary">{fmtNum(totalResults)}</span>
            <span className="ml-1">{cfg.shortLabel.toLowerCase()}</span>
          </div>
          <div className="text-theme-muted">
            <span className="font-data font-semibold text-theme-secondary">{fmt(totalSpend)}</span>
            <span className="ml-1">investidos</span>
          </div>
          <div className="text-theme-muted">
            <span className="font-data font-semibold" style={{ color: `var(${cfg.colorVar})` }}>{fmt(avgCost)}</span>
            <span className="ml-1">{cfg.costLabel.toLowerCase()}</span>
          </div>
        </div>
      </div>

      {/* Lista de criativos */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {top.map((cr, idx) => {
          const result = (cr[primary] as number) || 0
          const cost = result > 0 ? cr.spend / result : 0
          return (
            <div key={cr.id}
              className="rounded-xl border p-3 flex items-center gap-3 transition-colors"
              style={{ backgroundColor: 'var(--bg-card-hover)', borderColor: 'var(--border)' }}>
              <div className="text-[11px] font-bold font-data w-5 text-right flex-shrink-0"
                style={{ color: idx === 0 ? `var(${cfg.colorVar})` : 'var(--text-muted)' }}>
                #{idx + 1}
              </div>
              <Thumb url={cr.thumbnailUrl} name={cr.creativeName} />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-theme-primary leading-tight truncate">
                  {cr.creativeName || 'Criativo sem nome'}
                </p>
                <div className="flex items-center gap-2 mt-1 text-[10px] text-theme-muted">
                  <span className="font-data">{fmt(cr.spend)} investido</span>
                  {result > 0 && (
                    <>
                      <span>·</span>
                      <span className="font-data">{fmt(cost)} {cfg.costLabel.toLowerCase()}</span>
                    </>
                  )}
                </div>
              </div>
              <div className="text-right flex-shrink-0">
                <div className="text-base font-bold font-data" style={{ color: `var(${cfg.colorVar})` }}>
                  {fmtNum(result)}
                </div>
                <div className="text-[9px] uppercase tracking-wider text-theme-muted font-semibold">
                  {cfg.shortLabel}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
