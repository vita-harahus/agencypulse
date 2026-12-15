import { useMemo, useState } from 'react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { RotateCcw, Sparkles } from 'lucide-react'
import { useAppData } from '@/store/AppData'
import { forecast, historicRetention, renewalHeat, type Scenario } from '@/lib/forecast'
import { LINE_LABEL } from '@/lib/labels'
import { sum } from '@/lib/metrics'
import { cn, formatCompactMoney, formatMoney, formatPct } from '@/lib/utils'
import { Card, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/layout/AppShell'
import { ChartTooltip, Kpi } from '@/components/app/bits'

const SERIES = [
  { key: 'retained', name: 'Renewals kept', color: 'var(--chart-1)' },
  { key: 'pipeline', name: 'Pipeline closing', color: 'var(--chart-3)' },
  { key: 'newBiz', name: 'New business', color: 'var(--chart-2)' },
] as const

function Slider({
  label,
  value,
  min,
  max,
  step,
  show,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  step: number
  show: (v: number) => string
  onChange: (v: number) => void
}) {
  return (
    <label className="block">
      <span className="flex items-baseline justify-between gap-3 text-[13px]">
        <span className="text-ink-2">{label}</span>
        <span className="num font-semibold">{show(value)}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-2 w-full accent-brand"
      />
    </label>
  )
}

export default function Forecast() {
  const { scoped: db, now } = useAppData()
  const base = useMemo<Scenario>(
    () => ({ retention: Math.round(historicRetention(db.policies, now) * 100) / 100, winLift: 0, newBizPace: 1 }),
    [db.policies, now],
  )
  const [s, setS] = useState<Scenario | null>(null)
  const sc = s ?? base
  const set = (patch: Partial<Scenario>) => setS({ ...sc, ...patch })

  const rows = useMemo(() => forecast(db, now, sc), [db, now, sc])
  const baseRows = useMemo(() => forecast(db, now, base), [db, now, base])
  const heat = useMemo(() => renewalHeat(db.policies, now), [db.policies, now])

  const total = sum(rows.map((r) => r.total))
  const baseTotal = sum(baseRows.map((r) => r.total))
  const churn = sum(rows.map((r) => r.churned))
  const renewing = sum(rows.map((r) => r.retained + r.churned))
  const onePoint = Math.round(renewing * 0.01)
  const peak = heat.rows
    // Skip the next two months: there is no longer six weeks to prepare for them.
    .flatMap((r) => r.cells.map((v, i) => ({ line: r.line, month: heat.labels[i], v, i })))
    .filter((x) => x.i >= 2)
    .sort((a, b) => b.v - a.v)[0]
  const delta = total - baseTotal

  return (
    <div>
      <PageHeader
        title="Forecast"
        description="Twelve months of premium: what renews, what the pipeline brings and what new sales add. Move the levers to test a plan."
        actions={
          <Button variant="secondary" onClick={() => setS(null)} disabled={s === null}>
            <RotateCcw className="size-4" />
            Reset to today’s pace
          </Button>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Kpi
          label="Next 12 months"
          value={formatCompactMoney(total)}
          foot={
            <span
              className={cn('text-[12px]', delta === 0 ? 'text-muted' : delta > 0 ? 'text-st-won' : 'text-st-lost')}
            >
              {delta === 0
                ? 'At today’s pace'
                : `${delta > 0 ? '+' : '−'}${formatMoney(Math.abs(delta))} vs today’s pace`}
            </span>
          }
        />
        <Kpi
          label="Renewals at stake"
          value={formatCompactMoney(renewing)}
          foot={<span className="text-[12px] text-muted">Active policies renewing in the window</span>}
        />
        <Kpi
          label="Expected to walk"
          value={formatCompactMoney(churn)}
          foot={<span className="text-[12px] text-muted">At {formatPct(sc.retention)} retention</span>}
        />
        <Kpi
          label="One point of retention"
          value={formatCompactMoney(onePoint)}
          foot={<span className="text-[12px] text-muted">Worth more than most new leads</span>}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="min-w-0">
          <CardHeader title="Premium by month" description="Stacked by where the money comes from" />
          <div className="flex flex-wrap gap-x-4 gap-y-1 px-5 pb-2 text-[12.5px] text-ink-2">
            {SERIES.map((x) => (
              <span key={x.key} className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full" style={{ background: x.color }} />
                {x.name}
              </span>
            ))}
          </div>
          <div className="h-[300px] px-2 pb-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={rows} margin={{ left: 0, right: 12, top: 8 }}>
                <defs>
                  {SERIES.map((x) => (
                    <linearGradient key={x.key} id={`fc-${x.key}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={x.color} stopOpacity={0.45} />
                      <stop offset="100%" stopColor={x.color} stopOpacity={0.05} />
                    </linearGradient>
                  ))}
                </defs>
                <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 12, fill: 'var(--muted)' }}
                />
                <YAxis
                  width={52}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 12, fill: 'var(--muted)' }}
                  tickFormatter={(v: number) => formatCompactMoney(v)}
                />
                <Tooltip content={<ChartTooltip format={formatMoney} />} />
                {SERIES.map((x) => (
                  <Area
                    key={x.key}
                    name={x.name}
                    type="monotone"
                    dataKey={x.key}
                    stackId="1"
                    stroke={x.color}
                    strokeWidth={1.8}
                    fill={`url(#fc-${x.key})`}
                  />
                ))}
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <div className="min-w-0 space-y-4">
          <Card className="p-5">
            <h3 className="text-[15px] font-semibold tracking-[-0.015em]">Levers</h3>
            <div className="mt-4 space-y-5">
              <Slider
                label="Renewal retention"
                value={sc.retention}
                min={0.7}
                max={0.99}
                step={0.01}
                show={formatPct}
                onChange={(v) => set({ retention: v })}
              />
              <Slider
                label="Close rate uplift"
                value={sc.winLift}
                min={0}
                max={0.25}
                step={0.01}
                show={(v) => `+${Math.round(v * 100)} pts`}
                onChange={(v) => set({ winLift: v })}
              />
              <Slider
                label="New business pace"
                value={sc.newBizPace}
                min={0.5}
                max={2}
                step={0.05}
                show={(v) => `${v.toFixed(2)}×`}
                onChange={(v) => set({ newBizPace: v })}
              />
            </div>
          </Card>
          <Card className="ai-ring p-5">
            <p className="flex items-center gap-2 text-[12.5px] font-semibold text-ink-2">
              <Sparkles className="size-4" />
              Copilot read
            </p>
            <p className="mt-2 text-[13.5px] leading-relaxed text-ink-2">
              Each point of retention is worth <b className="text-ink">{formatMoney(onePoint)}</b>
              {peak && peak.v > 0 && (
                <>
                  . Your heaviest renewal month ahead is <b className="text-ink">{peak.month}</b> in{' '}
                  <b className="text-ink">{LINE_LABEL[peak.line]}</b> ({formatMoney(peak.v)}), so start outreach six
                  weeks before
                </>
              )}
              .
            </p>
          </Card>
        </div>
      </div>

      <Card className="mt-4 min-w-0">
        <CardHeader
          title="Renewal heatmap"
          description="Premium renewing by line and month. Stronger colour means a busier month."
        />
        <div className="px-5 pb-5">
          <div
            className="grid gap-1"
            style={{ gridTemplateColumns: `minmax(64px,88px) repeat(${heat.keys.length}, minmax(0,1fr))` }}
          >
            <span />
            {heat.labels.map((l, i) => (
              <span key={heat.keys[i]} className="truncate text-center text-[10.5px] text-muted sm:text-[11.5px]">
                {l}
              </span>
            ))}
            {heat.rows.map((r) => (
              <div key={r.line} className="contents">
                <span className="truncate self-center text-[12px] text-ink-2 sm:text-[12.5px]">
                  {LINE_LABEL[r.line]}
                </span>
                {r.cells.map((v, i) => (
                  <span
                    key={heat.keys[i]}
                    title={`${LINE_LABEL[r.line]}, ${heat.labels[i]}: ${formatMoney(v)}`}
                    className="aspect-square min-h-0 rounded-[6px] ring-1 ring-line sm:aspect-auto sm:h-9"
                    style={{
                      background:
                        v === 0
                          ? 'transparent'
                          : `color-mix(in oklab, var(--brand) ${Math.round(12 + (v / heat.max) * 88)}%, transparent)`,
                    }}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      </Card>
    </div>
  )
}
