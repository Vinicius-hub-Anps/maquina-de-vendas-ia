import type { ReactNode } from 'react'
import { Area, AreaChart, ResponsiveContainer } from 'recharts'

type SemanticColor = 'positive' | 'warning' | 'negative' | 'neutral'
type LegacyColor = 'blue' | 'green' | 'red' | 'yellow' | 'purple'

interface Props {
  title: string
  value: string | number
  subtitle?: string
  icon: ReactNode
  color?: LegacyColor | SemanticColor
  trend?: { value: number; positive: boolean }
  stagger?: number
  sparkline?: number[]
}

const colorMap: Record<string, string> = {
  positive: '--accent-green',
  warning: '--accent-yellow',
  negative: '--accent-red',
  neutral: '--accent-cyan',
  blue: '--accent-cyan',
  green: '--accent-green',
  red: '--accent-red',
  yellow: '--accent-yellow',
  purple: '--accent-purple',
}

export default function StatCard({ title, value, subtitle, icon, color = 'positive', trend, stagger = 0, sparkline }: Props) {
  const cssVar = colorMap[color] || colorMap.positive
  const sparkData = sparkline && sparkline.length > 0
    ? sparkline.map((v, i) => ({ i, v }))
    : null
  const gradientId = `spark-${color}-${title.replace(/\s+/g, '-').toLowerCase()}`

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-theme surface-card p-5 transition-all duration-300 hover:brightness-105 card-glow animate-card-in ${stagger ? `stagger-${stagger}` : ''}`}
      style={{
        '--glow-color': `var(${cssVar})`,
        borderColor: `color-mix(in srgb, var(${cssVar}) var(--glow-20), transparent)`,
        boxShadow: `var(--card-shadow) color-mix(in srgb, var(${cssVar}) var(--glow-30), transparent)`,
      } as React.CSSProperties}
    >
      {/* Top accent line */}
      <div
        className="absolute top-0 left-0 right-0 h-[1px] opacity-40"
        style={{ background: `linear-gradient(90deg, transparent, var(${cssVar}), transparent)` }}
      />

      <div className="flex items-start justify-between mb-3">
        <p className="text-[11px] font-semibold text-theme-tertiary uppercase tracking-widest">{title}</p>
        <div
          className="w-9 h-9 rounded-xl flex items-center justify-center"
          style={{
            backgroundColor: `color-mix(in srgb, var(${cssVar}) var(--glow-10), transparent)`,
            color: `var(${cssVar})`,
          }}
        >
          {icon}
        </div>
      </div>
      <p className="text-2xl font-bold font-data" style={{ color: `var(${cssVar})` }}>{value}</p>
      {subtitle && <p className="text-[11px] text-theme-muted mt-1.5">{subtitle}</p>}
      {trend && (
        <p
          className="text-[11px] mt-2 font-semibold font-data"
          style={{ color: trend.positive ? 'var(--accent-green)' : 'var(--accent-red)' }}
        >
          {trend.positive ? '↑' : '↓'} {Math.abs(trend.value)}% vs. período anterior
        </p>
      )}
      {sparkData && (
        <div className="mt-2 h-7 -mx-1 opacity-90 pointer-events-none">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={sparkData} margin={{ top: 2, right: 2, bottom: 2, left: 2 }}>
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={`var(${cssVar})`} stopOpacity={0.55} />
                  <stop offset="100%" stopColor={`var(${cssVar})`} stopOpacity={0} />
                </linearGradient>
              </defs>
              <Area
                type="monotone"
                dataKey="v"
                stroke={`var(${cssVar})`}
                strokeWidth={1.5}
                fill={`url(#${gradientId})`}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  )
}
