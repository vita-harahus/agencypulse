import { useMemo, useState, type DragEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AlarmClock, Columns3, List, Inbox } from 'lucide-react'
import { format, parseISO } from 'date-fns'
import { toast } from 'sonner'
import { useAppData, useMe } from '@/store/AppData'
import { OPEN_STAGES, SOURCE_LABEL, STAGE_DOT, STAGE_LABEL, STAGE_WEIGHT } from '@/lib/labels'
import { overdueFollowUps, staleLeads, sum } from '@/lib/metrics'
import type { Lead, Stage } from '@/lib/types'
import { cn, formatCompactMoney, formatMoney, timeAgo } from '@/lib/utils'
import { Card } from '@/components/ui/card'
import { Avatar, EmptyState } from '@/components/ui/misc'
import { PageHeader } from '@/components/layout/AppShell'
import { LineTag, StageBadge } from '@/components/app/bits'
import { LeadFilters, type LeadFilterState, type QuickView } from '@/components/app/LeadFilters'

export default function Pipeline() {
  const me = useMe()
  const { scoped: db, now, moveLead } = useAppData()
  const [params, setParams] = useSearchParams()
  const [mode, setMode] = useState<'board' | 'list'>(params.get('mode') === 'list' ? 'list' : 'board')
  const [mobileStage, setMobileStage] = useState<Stage>('new')
  const [dragOver, setDragOver] = useState<Stage | null>(null)
  const [f, setF] = useState<LeadFilterState>({
    q: '',
    agent: '',
    line: '',
    view: (['overdue', 'stale', 'closed'].includes(params.get('view') ?? '')
      ? params.get('view')
      : 'open') as QuickView,
  })

  const agents = db.users.filter((u) => u.role === 'agent')
  const agentName = (id: string) => db.users.find((u) => u.id === id)?.full_name ?? 'Unassigned'
  const today = format(now, 'yyyy-MM-dd')

  const { leads, counts } = useMemo(() => {
    const base = db.leads.filter(
      (l) =>
        (!f.agent || l.agent_id === f.agent) &&
        (!f.line || l.line === f.line) &&
        (!f.q || [l.name, l.company ?? '', l.city].some((s) => s.toLowerCase().includes(f.q.trim().toLowerCase()))),
    )
    const overdue = new Set(overdueFollowUps(base, now).map((l) => l.id))
    const stale = new Set(staleLeads(base, now).map((l) => l.id))
    const sets: Record<QuickView, (l: Lead) => boolean> = {
      open: (l) => OPEN_STAGES.includes(l.stage),
      overdue: (l) => overdue.has(l.id),
      stale: (l) => stale.has(l.id),
      closed: (l) => !OPEN_STAGES.includes(l.stage),
    }
    return {
      leads: base.filter(sets[f.view]).sort((a, b) => b.est_premium - a.est_premium),
      counts: {
        open: base.filter(sets.open).length,
        overdue: overdue.size,
        stale: stale.size,
        closed: base.filter(sets.closed).length,
      },
    }
  }, [db.leads, f, now])

  const setFilters = (v: LeadFilterState) => {
    setF(v)
    const next = new URLSearchParams(params)
    if (v.view === 'open') next.delete('view')
    else next.set('view', v.view)
    setParams(next, { replace: true })
  }

  const columns: Stage[] = f.view === 'closed' ? ['won', 'lost'] : OPEN_STAGES
  const onDrop = (e: DragEvent, stage: Stage) => {
    e.preventDefault()
    setDragOver(null)
    const id = e.dataTransfer.getData('text/lead')
    const lead = db.leads.find((l) => l.id === id)
    if (!lead || lead.stage === stage) return
    try {
      moveLead(id, stage)
      toast.success(`${lead.company ?? lead.name} moved to ${STAGE_LABEL[stage]}`)
    } catch (err) {
      toast.error((err as Error).message)
    }
  }

  const total = sum(leads.map((l) => l.est_premium))

  return (
    <div>
      <PageHeader
        title="Pipeline"
        description={
          <>
            <span className="num font-medium text-ink-2">{leads.length}</span> leads ·{' '}
            <span className="num font-medium text-ink-2">{formatMoney(total)}</span> annual premium
            {me.role === 'agent' ? ' · your leads only' : ''}
          </>
        }
        actions={
          <div className="inline-flex rounded-lg border border-line bg-surface p-0.5 shadow-card">
            {(
              [
                ['board', Columns3, 'Board'],
                ['list', List, 'List'],
              ] as const
            ).map(([id, Icon, label]) => (
              <button
                key={id}
                onClick={() => setMode(id)}
                className={cn(
                  'inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-[13px] font-medium',
                  mode === id ? 'bg-night text-on-night' : 'text-ink-2 hover:bg-line-2',
                )}
              >
                <Icon className="size-4" /> {label}
              </button>
            ))}
          </div>
        }
      />
      <LeadFilters value={f} onChange={setFilters} agents={agents} counts={counts} />

      {leads.length === 0 ? (
        <Card>
          <EmptyState icon={Inbox} title="No leads here" text="Try another view or clear the filters." />
        </Card>
      ) : mode === 'board' ? (
        <>
          {/* Phones show one stage at a time, so the board never scrolls sideways. */}
          <div className="mb-3 grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:hidden">
            {columns.map((s) => (
              <button
                key={s}
                onClick={() => setMobileStage(s)}
                className={cn(
                  'flex items-center justify-between gap-1 rounded-lg border px-2.5 py-2 text-[12.5px] font-medium',
                  (columns.includes(mobileStage) ? mobileStage : columns[0]) === s
                    ? 'border-night bg-night text-on-night'
                    : 'border-line bg-surface text-ink-2',
                )}
              >
                <span className="truncate">{STAGE_LABEL[s]}</span>
                <span className="num opacity-70">{leads.filter((l) => l.stage === s).length}</span>
              </button>
            ))}
          </div>
          <div className={cn('grid grid-cols-1 gap-3', columns.length === 2 ? 'lg:grid-cols-2' : 'lg:grid-cols-4')}>
            {columns.map((s) => {
              const ls = leads.filter((l) => l.stage === s)
              const shownOnPhone = (columns.includes(mobileStage) ? mobileStage : columns[0]) === s
              return (
                <section
                  key={s}
                  onDragOver={(e) => {
                    e.preventDefault()
                    setDragOver(s)
                  }}
                  onDragLeave={() => setDragOver((d) => (d === s ? null : d))}
                  onDrop={(e) => onDrop(e, s)}
                  className={cn(
                    'min-w-0 rounded-[14px] bg-line-2/70 p-2 transition',
                    !shownOnPhone && 'hidden lg:block',
                    dragOver === s && 'bg-brand-50 ring-2 ring-brand/40',
                  )}
                >
                  <header className="flex items-center justify-between gap-2 px-1.5 pb-2 pt-1">
                    <span className="inline-flex items-center gap-2 text-[13px] font-semibold">
                      <span className={cn('size-2 rounded-full', STAGE_DOT[s])} />
                      {STAGE_LABEL[s]}
                      <span className="num font-medium text-faint">{ls.length}</span>
                    </span>
                    <span className="num text-[12px] text-muted" title="Annual premium, weighted by stage">
                      {formatCompactMoney(sum(ls.map((l) => l.est_premium)))}
                      {STAGE_WEIGHT[s] > 0 && STAGE_WEIGHT[s] < 1 && (
                        <span className="text-faint"> · {Math.round(STAGE_WEIGHT[s] * 100)}%</span>
                      )}
                    </span>
                  </header>
                  <div className="space-y-2">
                    {ls.map((l) => (
                      <LeadCard
                        key={l.id}
                        lead={l}
                        agent={me.role === 'agent' ? null : agentName(l.agent_id)}
                        today={today}
                      />
                    ))}
                    {ls.length === 0 && (
                      <p className="rounded-lg border border-dashed border-line px-3 py-6 text-center text-[12px] text-faint">
                        Drop a lead here
                      </p>
                    )}
                  </div>
                </section>
              )
            })}
          </div>
        </>
      ) : (
        <Card className="overflow-hidden">
          <div className="hidden grid-cols-[minmax(0,2fr)_110px_minmax(0,1.2fr)_110px_minmax(0,1.6fr)] gap-4 border-b border-line bg-canvas px-5 py-2.5 text-[11.5px] font-semibold uppercase tracking-wide text-muted md:grid">
            <span>Lead</span>
            <span>Stage</span>
            <span>{me.role === 'agent' ? 'Source' : 'Agent'}</span>
            <span className="text-right">Premium</span>
            <span>Next step</span>
          </div>
          <ul className="divide-y divide-line-2">
            {leads.map((l) => {
              const late = l.next_step_at !== null && l.next_step_at < today && OPEN_STAGES.includes(l.stage)
              return (
                <li key={l.id}>
                  <Link
                    to={`/leads/${l.id}`}
                    className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 px-4 py-3 hover:bg-canvas md:grid-cols-[minmax(0,2fr)_110px_minmax(0,1.2fr)_110px_minmax(0,1.6fr)] md:items-center md:gap-4 md:px-5"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[13.5px] font-semibold">{l.company ?? l.name}</span>
                      <span className="flex items-center gap-2 truncate text-[12px] text-muted">
                        <LineTag line={l.line} /> · {l.city}
                      </span>
                    </span>
                    <span className="justify-self-end md:justify-self-start">
                      <StageBadge stage={l.stage} />
                    </span>
                    <span className="hidden min-w-0 truncate text-[13px] text-ink-2 md:block">
                      {me.role === 'agent' ? SOURCE_LABEL[l.source] : agentName(l.agent_id)}
                    </span>
                    <span className="num text-[13px] font-semibold md:text-right">{formatMoney(l.est_premium)}</span>
                    <span
                      className={cn(
                        'col-span-2 min-w-0 truncate text-[12.5px] md:col-span-1',
                        late ? 'font-medium text-danger' : 'text-muted',
                      )}
                    >
                      {l.stage === 'lost'
                        ? `Lost: ${l.lost_reason ?? 'no reason'}`
                        : l.next_step
                          ? `${l.next_step_at ? format(parseISO(l.next_step_at), 'MMM d') : ''} · ${l.next_step}`
                          : `Updated ${timeAgo(l.updated_at)}`}
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </Card>
      )}
    </div>
  )
}

function LeadCard({ lead: l, agent, today }: { lead: Lead; agent: string | null; today: string }) {
  const late = l.next_step_at !== null && l.next_step_at < today && OPEN_STAGES.includes(l.stage)
  return (
    <Link
      to={`/leads/${l.id}`}
      draggable
      onDragStart={(e) => e.dataTransfer.setData('text/lead', l.id)}
      className="block rounded-xl border border-line bg-surface p-3 shadow-card transition hover:border-faint hover:shadow-pop"
    >
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 truncate text-[13.5px] font-semibold">{l.company ?? l.name}</p>
        <p className="num shrink-0 text-[13px] font-semibold">{formatCompactMoney(l.est_premium)}</p>
      </div>
      <div className="mt-1 flex items-center gap-2 text-[12px] text-muted">
        <LineTag line={l.line} />
        <span className="truncate">· {SOURCE_LABEL[l.source]}</span>
      </div>
      {(l.next_step || l.lost_reason) && (
        <p
          className={cn(
            'mt-2 flex items-center gap-1.5 truncate rounded-md px-2 py-1 text-[12px]',
            late ? 'bg-danger-bg font-medium text-danger' : 'bg-canvas text-ink-2',
          )}
        >
          {late && <AlarmClock className="size-3.5 shrink-0" />}
          <span className="truncate">
            {l.stage === 'lost'
              ? l.lost_reason
              : `${l.next_step_at ? format(parseISO(l.next_step_at), 'MMM d') : ''} · ${l.next_step}`}
          </span>
        </p>
      )}
      {agent && (
        <div className="mt-2 flex items-center gap-1.5 text-[11.5px] text-muted">
          <Avatar name={agent} size={18} /> <span className="truncate">{agent}</span>
        </div>
      )}
    </Link>
  )
}
