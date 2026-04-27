import { PieChart as PieIcon } from 'lucide-react'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'

interface Props {
  resolvidos: number
  transferidos: number
}

export default function ResolvedVsTransferredDonut({ resolvidos, transferidos }: Props) {
  const total = resolvidos + transferidos
  const pctResolvidos = total > 0 ? Math.round((resolvidos / total) * 1000) / 10 : 0
  const pctTransferidos = total > 0 ? Math.round((transferidos / total) * 1000) / 10 : 0

  const data = [
    { name: 'Resolvidos pela IA', value: resolvidos, color: 'var(--accent-green)' },
    { name: 'Transferidos para humano', value: transferidos, color: 'var(--accent-yellow)' },
  ]

  return (
    <div className="rounded-2xl border border-theme surface-card p-5 h-full">
      <header className="flex items-center gap-2 mb-3">
        <PieIcon size={16} style={{ color: 'var(--accent-green)' }} />
        <h3 className="text-sm font-semibold text-theme-primary uppercase tracking-wide">
          Atendimentos resolvidos vs transferidos
        </h3>
      </header>

      {total === 0 ? (
        <div className="text-xs text-theme-tertiary text-center py-12">
          Sem atendimentos no período.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 items-center">
          <div className="relative h-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={78}
                  paddingAngle={2}
                  isAnimationActive={false}
                  stroke="none"
                >
                  {data.map((d, i) => (
                    <Cell key={i} fill={d.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--bg-card)',
                    border: '1px solid var(--border)',
                    borderRadius: 12,
                    color: 'var(--text-primary)',
                    fontFamily: 'DM Mono, monospace',
                    fontSize: 12,
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-2xl font-bold font-data text-theme-primary">{total.toLocaleString('pt-BR')}</span>
              <span className="text-[10px] uppercase tracking-widest text-theme-tertiary">Total</span>
            </div>
          </div>
          <ul className="space-y-2.5">
            <li className="flex items-start gap-2">
              <span className="w-2.5 h-2.5 rounded-full mt-1.5 shrink-0" style={{ backgroundColor: 'var(--accent-green)' }} />
              <div className="min-w-0">
                <p className="text-[11px] text-theme-tertiary">Resolvidos pela IA</p>
                <p className="text-sm font-semibold font-data text-theme-primary">
                  {resolvidos.toLocaleString('pt-BR')}{' '}
                  <span className="text-[11px] font-normal" style={{ color: 'var(--accent-green)' }}>
                    ({pctResolvidos.toFixed(1)}%)
                  </span>
                </p>
              </div>
            </li>
            <li className="flex items-start gap-2">
              <span className="w-2.5 h-2.5 rounded-full mt-1.5 shrink-0" style={{ backgroundColor: 'var(--accent-yellow)' }} />
              <div className="min-w-0">
                <p className="text-[11px] text-theme-tertiary">Transferidos para humano</p>
                <p className="text-sm font-semibold font-data text-theme-primary">
                  {transferidos.toLocaleString('pt-BR')}{' '}
                  <span className="text-[11px] font-normal" style={{ color: 'var(--accent-yellow)' }}>
                    ({pctTransferidos.toFixed(1)}%)
                  </span>
                </p>
              </div>
            </li>
          </ul>
        </div>
      )}
    </div>
  )
}
