import type { ReactNode } from 'react'
import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import {
  LINE_COLOR,
  LINE_LABEL,
  POLICY_STATUS_LABEL,
  POLICY_STATUS_STYLE,
  STAGE_LABEL,
  STAGE_STYLE,
} from '@/lib/labels'
import type { Line, PolicyStatus, Stage } from '@/lib/types'
import { cn, formatPct } from '@/lib/utils'
import { Card } from '@/components/ui/card'

export function StageBadge({ stage, className }: { stage: Stage; className?: string }) {
  return (
    <span
      className={cn('inline-flex rounded-md px-1.5 py-0.5 text-[11.5px] font-semibold', STAGE_STYLE[stage], className)}
    >
      {STAGE_LABEL[stage]}
    </span>
  )
}

export function PolicyStatusBadge({ status }: { status: PolicyStatus }) {
  return (
    <span
      className={cn('inline-flex rounded-md px-1.5 py-0.5 text-[11.5px] font-semibold', POLICY_STATUS_STYLE[status])}
    >
      {POLICY_STATUS_LABEL[status]}
    </span>
  )
}

export function LineTag({ line }: { line: Line }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[12.5px] text-ink-2">
      <span className="size-2 rounded-full" style={{ background: LINE_COLOR[line] }} />
      {LINE_LABEL[line]}
    </span>
  )
}

export function Delta({ value, suffix = 'vs last month' }: { value: number | null; suffix?: string }) {
  if (value === null || !Number.isFinite(value))
    return <span className="text-[12px] text-muted">No data last month</span>
  const up = value >= 0
  return (
    <span className="inline-flex items-center gap-1 text-[12px]">
      <span className={cn('inline-flex items-center font-semibold', up ? 'text-st-won' : 'text-st-lost')}>
        {up ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
        {formatPct(Math.abs(value))}
      </span>
      <span className="text-muted">{suffix}</span>
    </span>
  )
}

export function Progress({
  value,
  className,
  tone = 'brand',
}: {
  value: number
  className?: string
  tone?: 'brand' | 'accent' | 'danger'
}) {
  const pct = Math.max(0, Math.min(1, value))
  const color = tone === 'brand' ? 'bg-brand' : tone === 'accent' ? 'bg-accent' : 'bg-danger'
  return (
    <div className={cn('h-1.5 overflow-hidden rounded-full bg-line-2', className)}>
      <div
        className={cn('h-full rounded-full transition-[width] duration-700', color)}
        style={{ width: `${pct * 100}%` }}
      />
    </div>
  )
}

export function Kpi({
  label,
  value,
  foot,
  icon,
  className,
}: {
  label: string
  value: ReactNode
  foot?: ReactNode
  icon?: ReactNode
  className?: string
}) {
  return (
    <Card className={cn('flex min-w-0 flex-col p-4 sm:p-5', className)}>
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-[12.5px] font-medium text-muted">{label}</p>
        {icon && <span className="text-faint">{icon}</span>}
      </div>
      <p className="num mt-2 text-[26px] font-semibold leading-none tracking-[-0.03em] sm:text-[28px]">{value}</p>
      {foot && <div className="mt-3">{foot}</div>}
    </Card>
  )
}

export function ChartTooltip({
  active,
  payload,
  label,
  format,
}: {
  active?: boolean
  payload?: { name?: string; value?: number; color?: string; payload?: Record<string, unknown> }[]
  label?: string
  format: (n: number) => string
}) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2 text-[12px] shadow-pop">
      {label && <p className="mb-1 font-semibold">{label}</p>}
      {payload.map((p) => (
        <p key={p.name} className="flex items-center gap-1.5 text-ink-2">
          <span className="size-2 rounded-full" style={{ background: p.color }} />
          {p.name}: <span className="num font-semibold text-ink">{format(p.value ?? 0)}</span>
        </p>
      ))}
    </div>
  )
}
