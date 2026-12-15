import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarClock, ShieldAlert } from 'lucide-react'
import { differenceInCalendarDays, format, parseISO, subDays } from 'date-fns'
import { useAppData, useMe } from '@/store/AppData'
import { renewalsDue, sum } from '@/lib/metrics'
import type { Policy } from '@/lib/types'
import { cn, formatMoney } from '@/lib/utils'
import { Card, CardHeader } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/misc'
import { PageHeader } from '@/components/layout/AppShell'
import { LineTag } from '@/components/app/bits'

const WINDOWS = [30, 60, 90] as const

/** Simple churn signal: one-line clients and clients who lapsed before leave more often. */
function riskOf(policies: Policy[], p: Policy) {
  const mine = policies.filter((x) => x.client_id === p.client_id)
  const lines = new Set(mine.filter((x) => x.status === 'active').map((x) => x.line)).size
  const lapsedBefore = mine.some((x) => x.status === 'lapsed')
  if (lapsedBefore) return { level: 'high' as const, why: 'Let a policy lapse before' }
  if (lines <= 1 && p.premium > 12000) return { level: 'high' as const, why: 'Large premium, no bundle' }
  if (lines <= 1) return { level: 'medium' as const, why: 'Only one line with you' }
  return { level: 'low' as const, why: `${lines} lines bundled` }
}

const RISK_STYLE = {
  high: 'bg-st-lost-bg text-st-lost',
  medium: 'bg-st-nego-bg text-st-nego',
  low: 'bg-st-won-bg text-st-won',
}

export default function Renewals() {
  const me = useMe()
  const { scoped: db, now } = useAppData()
  const [days, setDays] = useState<(typeof WINDOWS)[number]>(60)

  const rows = useMemo(
    () => renewalsDue(db.policies, now, days).map((p) => ({ p, risk: riskOf(db.policies, p) })),
    [db.policies, now, days],
  )
  const lapsed = useMemo(
    () =>
      db.policies
        .filter((p) => p.status === 'lapsed' && parseISO(p.renews_at) >= subDays(now, 120))
        .sort((a, b) => b.premium - a.premium)
        .slice(0, 6),
    [db.policies, now],
  )
  const client = (id: string) => db.clients.find((c) => c.id === id)
  const agent = (id: string) => db.users.find((u) => u.id === id)?.full_name ?? ''
  const atRisk = rows.filter((r) => r.risk.level === 'high')

  return (
    <div>
      <PageHeader
        title="Renewals"
        description="Keeping a client costs far less than finding a new one. Start with the red ones."
        actions={
          <div className="inline-flex rounded-lg border border-line bg-surface p-0.5 shadow-card">
            {WINDOWS.map((w) => (
              <button
                key={w}
                onClick={() => setDays(w)}
                className={cn(
                  'h-8 rounded-md px-3 text-[13px] font-medium',
                  days === w ? 'bg-night text-on-night' : 'text-ink-2 hover:bg-line-2',
                )}
              >
                {w} days
              </button>
            ))}
          </div>
        }
      />

      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          ['Policies renewing', String(rows.length)],
          ['Premium to keep', formatMoney(sum(rows.map((r) => r.p.premium)))],
          ['High risk', `${atRisk.length} · ${formatMoney(sum(atRisk.map((r) => r.p.premium)))}`],
        ].map(([k, v], i) => (
          <Card key={k} className={cn('min-w-0 p-4', i === 2 && atRisk.length > 0 && 'border-st-lost/30')}>
            <p className="text-[12.5px] text-muted">{k}</p>
            <p className="num mt-1 truncate text-[22px] font-semibold tracking-[-0.02em]">{v}</p>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Card className="min-w-0 overflow-hidden">
          {rows.length === 0 ? (
            <EmptyState icon={CalendarClock} title="Nothing renews in this window" />
          ) : (
            <ul className="divide-y divide-line-2">
              {rows.map(({ p, risk }) => {
                const c = client(p.client_id)
                const left = differenceInCalendarDays(parseISO(p.renews_at), now)
                return (
                  <li key={p.id}>
                    <Link
                      to={`/clients/${p.client_id}`}
                      className="grid grid-cols-[56px_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 hover:bg-canvas sm:px-5"
                    >
                      <span className="rounded-lg bg-canvas py-1 text-center ring-1 ring-line">
                        <span className="block text-[10.5px] font-semibold uppercase text-muted">
                          {format(parseISO(p.renews_at), 'MMM')}
                        </span>
                        <span className="num block text-[17px] font-semibold leading-tight">
                          {format(parseISO(p.renews_at), 'd')}
                        </span>
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-[13.5px] font-semibold">{c?.name}</span>
                        <span className="flex min-w-0 flex-wrap items-center gap-x-2 text-[12px] text-muted">
                          <LineTag line={p.line} />
                          <span>{left === 0 ? 'today' : `in ${left} ${left === 1 ? 'day' : 'days'}`}</span>
                          {me.role !== 'agent' && <span className="truncate">· {agent(p.agent_id)}</span>}
                        </span>
                      </span>
                      <span className="text-right">
                        <span className="num block text-[13.5px] font-semibold">{formatMoney(p.premium)}</span>
                        <span
                          className={cn(
                            'mt-0.5 inline-block rounded px-1.5 py-0.5 text-[11px] font-semibold',
                            RISK_STYLE[risk.level],
                          )}
                          title={risk.why}
                        >
                          {risk.level === 'high' ? 'High risk' : risk.level === 'medium' ? 'Watch' : 'Safe'}
                        </span>
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>

        <div className="min-w-0 space-y-4">
          <Card>
            <CardHeader title="Why the risk score" />
            <ul className="space-y-2 px-5 pb-5 text-[13px] text-ink-2">
              <li>
                <span className="font-semibold text-st-lost">High:</span> let a policy lapse before, or a premium over
                $12K with no other line.
              </li>
              <li>
                <span className="font-semibold text-st-nego">Watch:</span> only one line with the agency.
              </li>
              <li>
                <span className="font-semibold text-st-won">Safe:</span> two or more lines bundled.
              </li>
            </ul>
          </Card>
          <Card>
            <CardHeader title="Win back" description="Lapsed in the last 4 months" />
            {lapsed.length === 0 ? (
              <p className="px-5 pb-5 text-[13px] text-muted">No recent lapses.</p>
            ) : (
              <ul className="space-y-2 px-5 pb-5">
                {lapsed.map((p) => (
                  <li key={p.id}>
                    <Link
                      to={`/clients/${p.client_id}`}
                      className="flex items-center gap-2 text-[13px] hover:text-brand-ink"
                    >
                      <ShieldAlert className="size-4 shrink-0 text-st-lost" />
                      <span className="min-w-0 flex-1 truncate">{client(p.client_id)?.name}</span>
                      <span className="num shrink-0 font-semibold">{formatMoney(p.premium)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}
