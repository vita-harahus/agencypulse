import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { AlarmClock, ArrowRight, CalendarClock, Hourglass, Sparkles, Target, TrendingUp, Trophy } from 'lucide-react'
import { format } from 'date-fns'
import { useAppData, useMe } from '@/store/AppData'
import { can } from '@/lib/scope'
import { LINE_COLOR, LINE_LABEL, STAGE_LABEL, OPEN_STAGES } from '@/lib/labels'
import {
  byCarrier,
  byLine,
  conversion,
  goalFor,
  leaderboard,
  monthRange,
  monthlyTrend,
  overdueFollowUps,
  pipeline,
  renewalsDue,
  sameDaysLastMonth,
  staleLeads,
  sum,
  writtenPremium,
} from '@/lib/metrics'
import { cn, formatCompactMoney, formatMoney, formatPct } from '@/lib/utils'
import { Card, CardHeader } from '@/components/ui/card'
import { Avatar } from '@/components/ui/misc'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/layout/AppShell'
import { ChartTooltip, Delta, Kpi, Progress } from '@/components/app/bits'

const STAGE_FILL: Record<string, string> = {
  new: 'var(--chart-4)',
  contacted: 'var(--chart-3)',
  quoted: 'var(--chart-2)',
  negotiation: 'var(--chart-1)',
}

function greeting(d: Date) {
  const h = d.getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

export default function Dashboard() {
  const me = useMe()
  const { scoped: db, now } = useAppData()

  const m = useMemo(() => {
    const month = monthRange(now)
    const cur = writtenPremium(db.policies, month)
    const prev = writtenPremium(db.policies, sameDaysLastMonth(now))
    const agents = db.users.filter((u) => u.role === 'agent')
    const goals = agents.map((a) => goalFor(db, a.id, now)).filter((g) => g !== null)
    const goal = sum(goals.map((g) => g.premium))
    const elapsed = now.getDate() / month.end.getDate()
    const renewals = renewalsDue(db.policies, now, 60)
    return {
      cur,
      prevDelta: prev.premium ? cur.premium / prev.premium - 1 : null,
      goal,
      goalProgress: goal ? cur.premium / goal : 0,
      expected: elapsed,
      pipe: pipeline(db.leads),
      conv: conversion(db.leads, now),
      renewals,
      renewalPremium: sum(renewals.map((p) => p.premium)),
      trend: monthlyTrend(db.policies, now),
      carriers: byCarrier(db, db.policies, month),
      lines: byLine(db.policies, month),
      board: leaderboard(db, now),
      overdue: overdueFollowUps(db.leads, now),
      stale: staleLeads(db.leads, now),
    }
  }, [db, now])

  const scopeText =
    me.role === 'owner'
      ? `${db.agency.name}, all teams`
      : me.role === 'manager'
        ? `${db.teams.find((t) => t.id === me.team_id)?.name ?? 'Your team'}, ${db.users.filter((u) => u.role === 'agent').length} agents`
        : 'Your own book of business'

  const onPace = m.goal ? m.goalProgress / Math.max(m.expected, 0.01) : null
  const attention = [
    { n: m.overdue.length, label: 'follow-ups overdue', to: '/pipeline?view=overdue', icon: AlarmClock },
    { n: m.stale.length, label: 'open leads untouched 7+ days', to: '/pipeline?view=stale', icon: Hourglass },
    {
      n: m.renewals.filter((p) => p.renews_at <= format(new Date(now.getTime() + 30 * 864e5), 'yyyy-MM-dd')).length,
      label: 'renewals in 30 days',
      to: '/renewals',
      icon: CalendarClock,
    },
  ].filter((a) => a.n > 0)

  return (
    <div>
      <PageHeader
        title={
          <>
            {greeting(now)}, <em className="italic">{me.full_name.split(' ')[0]}</em>
          </>
        }
        description={`${format(now, 'EEEE, MMMM d')} · ${scopeText}`}
        actions={
          <Link to="/ask">
            <Button variant="ai">
              <Sparkles /> Ask the dashboard
            </Button>
          </Link>
        }
      />

      {attention.length > 0 && (
        <div className="mb-5 flex flex-wrap gap-2">
          {attention.map((a) => (
            <Link
              key={a.label}
              to={a.to}
              className="group inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent-bg px-3 py-1.5 text-[13px] text-ink-2 transition hover:border-accent"
            >
              <a.icon className="size-4 text-accent" />
              <span className="num font-semibold text-ink">{a.n}</span> {a.label}
              <ArrowRight className="size-3.5 text-faint transition group-hover:translate-x-0.5" />
            </Link>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          label="Premium written this month"
          value={formatMoney(m.cur.premium)}
          icon={<TrendingUp className="size-4" />}
          foot={
            m.goal ? (
              <div>
                <div className="mb-1.5 flex items-center justify-between text-[12px]">
                  <span className="text-muted">
                    {formatPct(m.goalProgress)} of {formatCompactMoney(m.goal)} goal
                  </span>
                  <span
                    className={cn('font-semibold', onPace !== null && onPace >= 1 ? 'text-st-won' : 'text-st-nego')}
                  >
                    {onPace !== null && onPace >= 1 ? 'On pace' : 'Behind pace'}
                  </span>
                </div>
                <div className="relative">
                  <Progress value={m.goalProgress} tone={onPace !== null && onPace >= 1 ? 'brand' : 'accent'} />
                  <span
                    className="absolute -top-0.5 h-2.5 w-0.5 rounded bg-ink/60"
                    style={{ left: `${Math.min(99, m.expected * 100)}%` }}
                    title="Where you should be today"
                  />
                </div>
              </div>
            ) : (
              <Delta value={m.prevDelta} suffix="vs same days last month" />
            )
          }
        />
        <Kpi
          label="Weighted pipeline"
          value={formatMoney(m.pipe.weightedValue)}
          icon={<Target className="size-4" />}
          foot={
            <p className="text-[12px] text-muted">
              <span className="num font-semibold text-ink-2">{m.pipe.openCount}</span> open leads worth{' '}
              {formatCompactMoney(m.pipe.openValue)} a year
            </p>
          }
        />
        <Kpi
          label="Win rate, last 90 days"
          value={formatPct(m.conv.rate)}
          icon={<Trophy className="size-4" />}
          foot={
            <p className="text-[12px] text-muted">
              <span className="num font-semibold text-ink-2">{m.conv.won}</span> won of {m.conv.decided} decided
            </p>
          }
        />
        <Kpi
          label="Renewals in 60 days"
          value={formatMoney(m.renewalPremium)}
          icon={<CalendarClock className="size-4" />}
          foot={
            <Link to="/renewals" className="text-[12px] font-medium text-brand-ink hover:underline">
              {m.renewals.length} policies to keep →
            </Link>
          }
        />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="min-w-0 xl:col-span-2">
          <CardHeader
            title="Premium written by month"
            description="New and renewed policies, last 12 months"
            action={<Delta value={m.prevDelta} suffix="this month" />}
          />
          <div className="h-[260px] px-2 pb-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={m.trend} margin={{ left: 0, right: 12, top: 8 }}>
                <defs>
                  <linearGradient id="prem" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
                <XAxis
                  dataKey="month"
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
                <Area
                  name="Premium"
                  type="monotone"
                  dataKey="premium"
                  stroke="var(--chart-1)"
                  strokeWidth={2.2}
                  fill="url(#prem)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="min-w-0">
          <CardHeader
            title="Open pipeline"
            description="Annual premium by stage"
            action={
              <Link to="/pipeline" className="text-[12.5px] font-medium text-brand-ink hover:underline">
                Open
              </Link>
            }
          />
          <div className="space-y-3 px-5 pb-5">
            {m.pipe.stages
              .filter((s) => OPEN_STAGES.includes(s.stage))
              .map((s) => {
                const max = Math.max(
                  ...m.pipe.stages.filter((x) => OPEN_STAGES.includes(x.stage)).map((x) => x.value),
                  1,
                )
                return (
                  <div key={s.stage}>
                    <div className="mb-1 flex items-center justify-between gap-2 text-[12.5px]">
                      <span className="font-medium text-ink-2">
                        {STAGE_LABEL[s.stage]} <span className="num text-faint">· {s.count}</span>
                      </span>
                      <span className="num font-semibold">{formatCompactMoney(s.value)}</span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-line-2">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${(s.value / max) * 100}%`, background: STAGE_FILL[s.stage] }}
                      />
                    </div>
                  </div>
                )
              })}
            <div className="mt-2 flex items-center justify-between rounded-lg bg-brand-50 px-3 py-2 text-[12.5px]">
              <span className="text-ink-2">Likely to close, weighted by stage</span>
              <span className="num font-semibold text-brand-ink">{formatCompactMoney(m.pipe.weightedValue)}</span>
            </div>
          </div>
        </Card>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
        {me.role === 'agent' ? (
          <MyMonth />
        ) : (
          <Card className="min-w-0 xl:col-span-2">
            <CardHeader
              title="Team leaderboard"
              description={`${format(now, 'MMMM')} premium against each agent's goal`}
              action={
                can.setGoals(me.role) && (
                  <Link to="/team" className="text-[12.5px] font-medium text-brand-ink hover:underline">
                    Set goals
                  </Link>
                )
              }
            />
            <ul className="divide-y divide-line-2 px-5 pb-3">
              {m.board.map((r, i) => (
                <li key={r.user.id} className="flex items-center gap-3 py-2.5">
                  <span
                    className={cn(
                      'num flex size-6 shrink-0 items-center justify-center rounded-md text-[12px] font-semibold',
                      i === 0 ? 'btn-metal' : 'bg-line-2 text-muted',
                    )}
                  >
                    {i + 1}
                  </span>
                  <Avatar name={r.user.full_name} size={30} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-[13.5px] font-semibold">{r.user.full_name}</p>
                      <p className="num shrink-0 text-[13.5px] font-semibold">{formatMoney(r.premium)}</p>
                    </div>
                    <div className="mt-1.5 flex items-center gap-3">
                      <Progress
                        value={r.progress ?? 0}
                        className="flex-1"
                        tone={r.pace !== null && r.pace < 0.85 ? 'accent' : 'brand'}
                      />
                      <span className="num w-[86px] shrink-0 text-right text-[11.5px] text-muted sm:w-[120px]">
                        {r.goal ? (
                          <>
                            {formatPct(r.progress ?? 0)}
                            <span className="hidden sm:inline"> of {formatCompactMoney(r.goal)}</span>
                          </>
                        ) : (
                          'No goal set'
                        )}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        )}

        <Card className="min-w-0">
          <CardHeader
            title="By carrier"
            description={
              can.seeCommission(me.role) ? 'Premium and expected commission this month' : 'Premium this month'
            }
          />
          {m.carriers.length === 0 ? (
            <p className="px-5 pb-6 text-[13px] text-muted">No policies written yet this month.</p>
          ) : (
            <div className="flex flex-col items-center gap-2 px-5 pb-5 sm:flex-row xl:flex-col 2xl:flex-row">
              <div className="size-[150px] shrink-0">
                <PieChart width={150} height={150}>
                  <Pie
                    data={m.carriers}
                    dataKey="premium"
                    nameKey="name"
                    innerRadius={46}
                    outerRadius={70}
                    paddingAngle={2}
                  >
                    {m.carriers.map((c) => (
                      <Cell key={c.id} fill={c.color} stroke="none" />
                    ))}
                  </Pie>
                  <Tooltip content={<ChartTooltip format={formatMoney} />} />
                </PieChart>
              </div>
              <ul className="w-full min-w-0 space-y-2">
                {m.carriers.map((c) => (
                  <li key={c.id} className="flex items-center gap-2 text-[12.5px]">
                    <span className="size-2.5 shrink-0 rounded-sm" style={{ background: c.color }} />
                    <span className="min-w-0 flex-1 truncate text-ink-2">{c.name}</span>
                    <span className="num font-semibold">{formatCompactMoney(c.premium)}</span>
                    {can.seeCommission(me.role) && (
                      <span className="num w-14 text-right text-muted">{formatCompactMoney(c.commission)}</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="border-t border-line-2 px-5 py-4">
            <p className="mb-2 text-[12px] font-medium text-muted">By line of business</p>
            <div style={{ height: Math.max(80, m.lines.length * 30) }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={m.lines.map((l) => ({ ...l, name: LINE_LABEL[l.line] }))}
                  layout="vertical"
                  margin={{ left: 0, right: 8 }}
                >
                  <XAxis type="number" hide />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={84}
                    interval={0}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 12, fill: 'var(--ink-2)' }}
                  />
                  <Tooltip cursor={{ fill: 'var(--line-2)' }} content={<ChartTooltip format={formatMoney} />} />
                  <Bar name="Premium" dataKey="premium" radius={[0, 4, 4, 0]} barSize={12}>
                    {m.lines.map((l) => (
                      <Cell key={l.line} fill={LINE_COLOR[l.line]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </Card>
      </div>
    </div>
  )
}

/** An agent's own month: goal, pace, and what to do next. */
function MyMonth() {
  const me = useMe()
  const { scoped: db, now } = useAppData()
  const row = leaderboard(db, now).find((r) => r.user.id === me.id)
  const next = db.leads
    .filter((l) => OPEN_STAGES.includes(l.stage) && l.next_step_at)
    .sort((a, b) => (a.next_step_at ?? '').localeCompare(b.next_step_at ?? ''))
    .slice(0, 5)
  const left = row?.goal ? Math.max(0, row.goal - row.premium) : null
  return (
    <Card className="min-w-0 xl:col-span-2">
      <CardHeader title="My month" description={row?.goal ? `Goal ${formatMoney(row.goal)}` : 'No goal set yet'} />
      <div className="grid gap-5 px-5 pb-5 md:grid-cols-[220px_1fr]">
        <div className="rounded-2xl bg-side p-4 text-white ring-1 ring-white/10">
          <p className="text-[12px] text-white/60">Still to write</p>
          <p className="num mt-1 text-[28px] font-semibold tracking-[-0.03em]">
            {left === null ? '—' : formatMoney(left)}
          </p>
          <Progress value={row?.progress ?? 0} className="mt-3 bg-white/15" />
          <p className="mt-2 text-[12px] text-white/60">
            {row?.pace == null
              ? 'Ask your team lead to set a goal.'
              : row.pace >= 1
                ? 'You are ahead of pace. Keep going.'
                : `About ${formatPct(1 - row.pace)} behind where you should be today.`}
          </p>
        </div>
        <div className="min-w-0">
          <p className="mb-2 text-[12px] font-medium text-muted">Next steps</p>
          <ul className="space-y-1.5">
            {next.map((l) => (
              <li key={l.id}>
                <Link to={`/leads/${l.id}`} className="flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-canvas">
                  <span
                    className={cn(
                      'num w-14 shrink-0 text-[12px] font-semibold',
                      (l.next_step_at ?? '') < format(now, 'yyyy-MM-dd') ? 'text-danger' : 'text-ink-2',
                    )}
                  >
                    {format(new Date(`${l.next_step_at}T12:00:00`), 'MMM d')}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[13px]">
                    <span className="font-medium">{l.company ?? l.name}</span>
                    <span className="text-muted"> · {l.next_step}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Card>
  )
}
