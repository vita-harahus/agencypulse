import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Building2, Search, User as UserIcon, UsersRound } from 'lucide-react'
import { useAppData, useMe } from '@/store/AppData'
import { LINE_COLOR } from '@/lib/labels'
import { sum } from '@/lib/metrics'
import type { Line } from '@/lib/types'
import { cn, formatMoney, formatShortDate } from '@/lib/utils'
import { Card } from '@/components/ui/card'
import { Input, Select } from '@/components/ui/field'
import { EmptyState } from '@/components/ui/misc'
import { PageHeader } from '@/components/layout/AppShell'

type Sort = 'premium' | 'name' | 'renewal'

export default function Clients() {
  const me = useMe()
  const { scoped: db, now } = useAppData()
  const [q, setQ] = useState('')
  const [kind, setKind] = useState<'' | 'personal' | 'business'>('')
  const [sort, setSort] = useState<Sort>('premium')
  const today = now.toISOString().slice(0, 10)

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase()
    return db.clients
      .filter(
        (c) => (!kind || c.kind === kind) && (!term || `${c.name} ${c.city} ${c.email}`.toLowerCase().includes(term)),
      )
      .map((c) => {
        const ps = db.policies.filter((p) => p.client_id === c.id && p.status !== 'cancelled')
        const active = ps.filter((p) => p.status === 'active' || p.status === 'pending')
        const next =
          active
            .map((p) => p.renews_at)
            .filter((d) => d >= today)
            .sort()[0] ?? null
        return {
          c,
          premium: sum(active.map((p) => p.premium)),
          lines: [...new Set(active.map((p) => p.line))] as Line[],
          count: active.length,
          next,
          lapsed: ps.some((p) => p.status === 'lapsed'),
        }
      })
      .sort((a, b) =>
        sort === 'premium'
          ? b.premium - a.premium
          : sort === 'name'
            ? a.c.name.localeCompare(b.c.name)
            : (a.next ?? '9').localeCompare(b.next ?? '9'),
      )
  }, [db, q, kind, sort, today])

  const agentName = (id: string) => db.users.find((u) => u.id === id)?.full_name ?? ''
  const bundled = rows.filter((r) => r.lines.length > 1).length

  return (
    <div>
      <PageHeader
        title="Clients"
        description={
          <>
            <span className="num font-medium text-ink-2">{rows.length}</span> clients ·{' '}
            <span className="num font-medium text-ink-2">{formatMoney(sum(rows.map((r) => r.premium)))}</span> in force
            · {rows.length ? Math.round((bundled / rows.length) * 100) : 0}% hold more than one line
          </>
        }
      />
      <div className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_170px_170px]">
        <div className="relative min-w-0">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search clients"
            className="pl-9"
            aria-label="Search clients"
          />
        </div>
        <Select value={kind} onChange={(e) => setKind(e.target.value as typeof kind)} aria-label="Client type">
          <option value="">Personal and business</option>
          <option value="personal">Personal</option>
          <option value="business">Business</option>
        </Select>
        <Select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort">
          <option value="premium">Largest premium first</option>
          <option value="renewal">Next renewal first</option>
          <option value="name">Name A–Z</option>
        </Select>
      </div>

      {rows.length === 0 ? (
        <Card>
          <EmptyState icon={UsersRound} title="No clients match" text="Clear the search to see everyone." />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-3">
          {rows.map((r) => (
            <Link
              key={r.c.id}
              to={`/clients/${r.c.id}`}
              className="group min-w-0 rounded-[14px] border border-line bg-surface p-4 shadow-card transition hover:border-faint hover:shadow-pop"
            >
              <div className="flex items-start gap-3">
                <span
                  className={cn(
                    'flex size-10 shrink-0 items-center justify-center rounded-xl',
                    r.c.kind === 'business' ? 'bg-night text-on-night' : 'bg-brand-50 text-brand-ink ring-1 ring-line',
                  )}
                >
                  {r.c.kind === 'business' ? <Building2 className="size-5" /> : <UserIcon className="size-5" />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="truncate text-[14px] font-semibold">{r.c.name}</p>
                    <p className="num shrink-0 text-[14px] font-semibold">{formatMoney(r.premium)}</p>
                  </div>
                  <p className="truncate text-[12.5px] text-muted">
                    {r.c.city}
                    {me.role !== 'agent' && ` · ${agentName(r.c.agent_id)}`}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between gap-2 border-t border-line-2 pt-3 text-[12px]">
                <span className="flex min-w-0 items-center gap-1">
                  {r.lines.map((l) => (
                    <span
                      key={l}
                      className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 font-medium capitalize text-ink-2 ring-1 ring-line"
                    >
                      <span className="size-1.5 rounded-full" style={{ background: LINE_COLOR[l] }} />
                      {l}
                    </span>
                  ))}
                  {r.count === 0 && <span className="text-muted">No active policy</span>}
                  {r.lapsed && (
                    <span className="rounded bg-st-lost-bg px-1.5 py-0.5 font-medium text-st-lost">Lapsed</span>
                  )}
                </span>
                <span className="shrink-0 text-muted">{r.next ? `Renews ${formatShortDate(r.next)}` : ''}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
