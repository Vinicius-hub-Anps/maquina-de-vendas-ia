import { MessageCircle } from 'lucide-react'

interface Props {
  whatsapp: number
  instagram: number
  web?: number
  stagger?: number
}

const CHANNELS = [
  { key: 'whatsapp', label: 'WhatsApp', cssVar: '--accent-green' },
  { key: 'instagram', label: 'Instagram', cssVar: '--accent-purple' },
  { key: 'web', label: 'Web Chat', cssVar: '--accent-cyan' },
] as const

export default function ChannelMixCard({ whatsapp, instagram, web = 0, stagger = 0 }: Props) {
  const data = { whatsapp, instagram, web }
  const total = whatsapp + instagram + web
  const cssVar = '--accent-cyan'

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-theme surface-card p-5 transition-all duration-300 hover:brightness-105 card-glow animate-card-in ${stagger ? `stagger-${stagger}` : ''}`}
      style={{
        '--glow-color': `var(${cssVar})`,
        borderColor: `color-mix(in srgb, var(${cssVar}) var(--glow-20), transparent)`,
        boxShadow: `var(--card-shadow) color-mix(in srgb, var(${cssVar}) var(--glow-30), transparent)`,
      } as React.CSSProperties}
    >
      <div
        className="absolute top-0 left-0 right-0 h-[1px] opacity-40"
        style={{ background: `linear-gradient(90deg, transparent, var(${cssVar}), transparent)` }}
      />

      <div className="flex items-start justify-between mb-3">
        <p className="text-[11px] font-semibold text-theme-tertiary uppercase tracking-widest">Canais de origem</p>
        <div
          className="w-9 h-9 rounded-xl flex items-center justify-center"
          style={{
            backgroundColor: `color-mix(in srgb, var(${cssVar}) var(--glow-10), transparent)`,
            color: `var(${cssVar})`,
          }}
        >
          <MessageCircle size={16} />
        </div>
      </div>

      {total === 0 ? (
        <p className="text-xs text-theme-tertiary py-3">Sem atendimentos no período.</p>
      ) : (
        <ul className="space-y-2 mt-1">
          {CHANNELS.map((ch) => {
            const pct = data[ch.key]
            if (!pct && ch.key === 'web') return null
            return (
              <li key={ch.key} className="flex items-center gap-2">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: `var(${ch.cssVar})` }}
                />
                <span className="text-[12px] text-theme-secondary flex-1 min-w-0 truncate">{ch.label}</span>
                <span className="relative h-1.5 w-20 rounded-full bg-[color-mix(in_srgb,var(--text-primary)_8%,transparent)] overflow-hidden">
                  <span
                    className="absolute inset-y-0 left-0 rounded-full"
                    style={{
                      width: `${Math.max(0, Math.min(100, pct))}%`,
                      backgroundColor: `var(${ch.cssVar})`,
                    }}
                  />
                </span>
                <span
                  className="text-[11px] font-semibold font-data w-10 text-right"
                  style={{ color: `var(${ch.cssVar})` }}
                >
                  {pct.toFixed(0)}%
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
