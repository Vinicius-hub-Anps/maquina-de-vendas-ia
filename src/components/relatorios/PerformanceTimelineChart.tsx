import { Activity } from 'lucide-react'
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { SeriePoint } from '@/hooks/useReportMetrics'

interface Props {
  data: SeriePoint[]
}

const SHORT_DATE = (iso: string) => {
  const [, m, d] = iso.split('-')
  return `${parseInt(d, 10)}/${parseInt(m, 10)}`
}

export default function PerformanceTimelineChart({ data }: Props) {
  const empty = !data || data.length === 0
  const series = (data || []).map((p) => ({ ...p, label: SHORT_DATE(p.date) }))

  return (
    <div className="rounded-2xl border border-theme surface-card p-5 h-full">
      <header className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Activity size={16} style={{ color: 'var(--accent-cyan)' }} />
          <h3 className="text-sm font-semibold text-theme-primary uppercase tracking-wide">
            Desempenho ao longo do tempo
          </h3>
        </div>
        <span className="text-[11px] text-theme-tertiary">Diário</span>
      </header>

      {empty ? (
        <div className="text-xs text-theme-tertiary text-center py-12">
          Sem dados no período.
        </div>
      ) : (
        <div className="h-[280px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={series} margin={{ top: 8, right: 12, bottom: 0, left: -10 }}>
              <CartesianGrid stroke="var(--border)" strokeDasharray="2 4" vertical={false} opacity={0.5} />
              <XAxis
                dataKey="label"
                tick={{ fill: 'var(--text-tertiary)', fontSize: 11, fontFamily: 'DM Mono, monospace' }}
                axisLine={{ stroke: 'var(--border)' }}
                tickLine={false}
                minTickGap={20}
              />
              <YAxis
                tick={{ fill: 'var(--text-tertiary)', fontSize: 11, fontFamily: 'DM Mono, monospace' }}
                axisLine={false}
                tickLine={false}
                width={40}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border)',
                  borderRadius: 12,
                  color: 'var(--text-primary)',
                  fontFamily: 'DM Mono, monospace',
                  fontSize: 12,
                }}
                labelStyle={{ color: 'var(--text-secondary)' }}
              />
              <Legend
                iconType="circle"
                wrapperStyle={{ fontSize: 11, color: 'var(--text-tertiary)', paddingTop: 4 }}
              />
              <Line
                type="monotone"
                dataKey="atendimentos"
                name="Atendimentos"
                stroke="var(--accent-cyan)"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
              />
              <Line
                type="monotone"
                dataKey="resolvidos"
                name="Resolvidos pela IA"
                stroke="var(--accent-green)"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
              />
              <Line
                type="monotone"
                dataKey="transferidos"
                name="Transferidos para humano"
                stroke="var(--accent-yellow)"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  )
}
