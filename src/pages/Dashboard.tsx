import { useMemo, useState } from 'react'
import {
  Bot,
  CalendarCheck,
  Handshake,
  Loader2,
  MessageCircle,
  Percent,
  RefreshCw,
  Target,
  TrendingUp,
  Users,
} from 'lucide-react'
import PageHeader from '../components/PageHeader'
import StatCard from '../components/StatCard'
import DateRangePicker, { defaultRange } from '../components/DateRangePicker'
import KPISection from '../components/relatorios/KPISection'
import ChannelMixCard from '../components/relatorios/ChannelMixCard'
import PerformanceTimelineChart from '../components/relatorios/PerformanceTimelineChart'
import ResolvedVsTransferredDonut from '../components/relatorios/ResolvedVsTransferredDonut'
import AppointmentHeatmap from '../components/relatorios/AppointmentHeatmap'
import TopSlotsCard from '../components/relatorios/TopSlotsCard'
import TimeToScheduleCard from '../components/relatorios/TimeToScheduleCard'
import LostReasonsCard from '../components/relatorios/LostReasonsCard'
import { useReportMetrics } from '../hooks/useReportMetrics'
import { useAgentsData } from '@/hooks/useAgentsData'
import { useTenant } from '@/contexts/TenantContext'

export default function Dashboard() {
  const [range, setRange] = useState(() => defaultRange(7))
  const { hasFeature } = useTenant()

  const periodDays = useMemo(
    () => Math.max(1, Math.round((range.to.getTime() - range.from.getTime()) / 86400000)),
    [range]
  )

  // Fonte primaria: agendamentos consistentes com /agendamentos.
  const agents = useAgentsData({
    from: range.from.toISOString(),
    to: range.to.toISOString(),
  })

  // Fonte secundaria: serie diaria, canais, resolvidos/transferidos, lost reasons, heatmap.
  const { data: report, isFetching, error, refetch } = useReportMetrics(range)
  const stats = report?.stats

  // Sparklines: extrai serie diaria do report. Memoiza pra evitar refs novas a cada render.
  const sparkAtendimentos = useMemo(
    () => stats?.serie_diaria?.map((p) => p.atendimentos) ?? [],
    [stats?.serie_diaria]
  )
  const sparkResolvidos = useMemo(
    () => stats?.serie_diaria?.map((p) => p.resolvidos) ?? [],
    [stats?.serie_diaria]
  )
  const sparkConversas = useMemo(
    () => stats?.serie_diaria?.map((p) => p.atendimentos) ?? [],
    [stats?.serie_diaria]
  )

  const totalAtendimentos = agents.chatsWhatsapp + agents.chatsInstagram
  const totalAgendamentos = agents.agendamentosCount
  const taxa = totalAtendimentos > 0
    ? Math.round((totalAgendamentos / totalAtendimentos) * 1000) / 10
    : 0

  const loading = agents.loading
  const showInteligencia = hasFeature('relatorios_inteligencia')

  const conversasUnicas = stats?.conversas_unicas ?? 0
  const crescimento = stats?.crescimento_pct ?? 0
  const canais = stats?.canais_pct ?? { whatsapp: 0, instagram: 0, web: 0 }
  const resolvidos = stats?.resolvidos_ia
  const transferidos = stats?.transferidos_humano
  const serieDiaria = stats?.serie_diaria ?? []

  return (
    <div>
      <PageHeader
        title="Relatórios"
        description="Visão geral do desempenho do agente de IA"
        action={
          <div className="flex items-center gap-2">
            <DateRangePicker value={range} onChange={setRange} />
            <button
              onClick={() => { agents.refetch?.(); refetch() }}
              disabled={isFetching || loading}
              className="flex items-center gap-2 text-xs font-medium px-3 py-2 rounded-xl border border-theme surface-card hover:brightness-110 transition disabled:opacity-60"
            >
              {isFetching || loading ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
              Atualizar
            </button>
          </div>
        }
      />

      {error && (
        <div className="mb-4 text-xs text-red-400 bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3">
          Erro ao carregar relatório: {error instanceof Error ? error.message : 'desconhecido'}
        </div>
      )}

      {loading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="rounded-2xl border border-theme surface-card p-5 h-28 animate-pulse" />
          ))}
        </div>
      )}

      {!loading && (
        <>
          {/* 1. VOLUME E ADOÇÃO */}
          <KPISection index={1} title="Volume e adoção" accent="cyan">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard
                title="Atendimentos totais"
                value={totalAtendimentos.toLocaleString('pt-BR')}
                subtitle={stats?.atendimentos_anterior !== undefined
                  ? `${stats.atendimentos_anterior.toLocaleString('pt-BR')} no período anterior`
                  : undefined}
                icon={<MessageCircle size={18} />}
                color="neutral"
                trend={stats?.crescimento_pct !== undefined && stats.crescimento_pct !== 0
                  ? { value: stats.crescimento_pct, positive: stats.crescimento_pct >= 0 }
                  : undefined}
                sparkline={sparkAtendimentos}
              />
              <StatCard
                title="Conversas únicas"
                value={conversasUnicas.toLocaleString('pt-BR')}
                subtitle="por conversation_id"
                icon={<Users size={18} />}
                color="purple"
                sparkline={sparkConversas}
              />
              <ChannelMixCard
                whatsapp={canais.whatsapp}
                instagram={canais.instagram}
                web={canais.web}
              />
              <StatCard
                title="Crescimento"
                value={`${crescimento >= 0 ? '+' : ''}${crescimento.toFixed(1)}%`}
                subtitle="vs. período anterior"
                icon={<TrendingUp size={18} />}
                color={crescimento >= 0 ? 'positive' : 'negative'}
                sparkline={sparkAtendimentos}
              />
            </div>
          </KPISection>

          {/* 2. EFICIÊNCIA OPERACIONAL */}
          <KPISection index={2} title="Eficiência operacional" accent="green">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <StatCard
                title="Resolvidos pela IA"
                value={`${resolvidos?.pct?.toFixed(1) ?? '0.0'}%`}
                subtitle={resolvidos
                  ? `${resolvidos.count.toLocaleString('pt-BR')} de ${(resolvidos.count + (transferidos?.count ?? 0)).toLocaleString('pt-BR')}`
                  : undefined}
                icon={<Bot size={18} />}
                color="positive"
                sparkline={sparkResolvidos}
              />
              <StatCard
                title="Transferências para humano"
                value={(transferidos?.count ?? 0).toLocaleString('pt-BR')}
                subtitle={transferidos ? `${transferidos.pct.toFixed(1)}% do total` : undefined}
                icon={<Handshake size={18} />}
                color="warning"
              />
            </div>
          </KPISection>

          {/* 4. IMPACTO NO NEGÓCIO (Bloco 3 — Qualidade — fica para Fase 2) */}
          <KPISection index={4} title="Impacto no negócio" accent="purple">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <StatCard
                title="Taxa de qualificados"
                value={`${taxa}%`}
                subtitle={`${totalAgendamentos.toLocaleString('pt-BR')} de ${totalAtendimentos.toLocaleString('pt-BR')}`}
                icon={<Target size={18} />}
                color={taxa >= 15 ? 'positive' : taxa >= 8 ? 'warning' : 'negative'}
              />
              <StatCard
                title="Agendamentos"
                value={totalAgendamentos.toLocaleString('pt-BR')}
                subtitle="agendados pela IA no período"
                icon={<CalendarCheck size={18} />}
                color="positive"
              />
            </div>
          </KPISection>

          {/* Gráfico principal + Donut */}
          {stats && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-6">
              <div className="lg:col-span-8">
                <PerformanceTimelineChart data={serieDiaria} />
              </div>
              <div className="lg:col-span-4">
                <ResolvedVsTransferredDonut
                  resolvidos={resolvidos?.count ?? 0}
                  transferidos={transferidos?.count ?? 0}
                />
              </div>
            </div>
          )}

          {/* 5. INTELIGÊNCIA DO AGENTE — gated por feature flag */}
          {showInteligencia && stats && (
            <KPISection index={5} title="Inteligência do agente" accent="yellow">
              <LostReasonsCard
                reasons={stats.top_lost_reasons}
                totalAnalisados={stats.total_analisados}
                totalNaoAgendaram={stats.nao_agendaram.total}
                periodDays={periodDays}
                cwBaseUrl={report?.cw_base_url ?? null}
                cwAccountId={report?.cw_account_id ?? null}
              />
            </KPISection>
          )}

          {/* Detalhamentos operacionais (heatmap + slots + tempo até agendar) */}
          {stats && (
            <>
              <div className="mb-6">
                <AppointmentHeatmap agendamentos={agents.agendamentos} dateFrom={range.from} dateTo={range.to} />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                <TopSlotsCard topDowHora={stats.top_dow_hora} valorMedio={0} />
                <TimeToScheduleCard tempo={stats.tempo_ate_agendar} />
              </div>
            </>
          )}
        </>
      )}
    </div>
  )
}
