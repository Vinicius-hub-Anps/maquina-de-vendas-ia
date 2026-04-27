import type { ReactNode } from 'react'

type Accent = 'cyan' | 'green' | 'yellow' | 'purple' | 'red'

interface Props {
  index: number
  title: string
  accent?: Accent
  action?: ReactNode
  children: ReactNode
}

const accentVar: Record<Accent, string> = {
  cyan: '--accent-cyan',
  green: '--accent-green',
  yellow: '--accent-yellow',
  purple: '--accent-purple',
  red: '--accent-red',
}

export default function KPISection({ index, title, accent = 'cyan', action, children }: Props) {
  const cssVar = accentVar[accent]
  return (
    <section className="mb-6">
      <header className="flex items-center justify-between mb-3 px-1">
        <h2
          className="text-[11px] font-semibold uppercase tracking-widest"
          style={{ color: `var(${cssVar})` }}
        >
          <span className="opacity-70 mr-1">{index}.</span>
          {title}
        </h2>
        {action && <div className="text-[11px]">{action}</div>}
      </header>
      {children}
    </section>
  )
}
