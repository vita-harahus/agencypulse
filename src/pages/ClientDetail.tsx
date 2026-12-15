import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Check, Lightbulb, Mail, MapPin, Phone, XCircle } from 'lucide-react'
import { useAppData } from '@/store/AppData'
import { LINE_LABEL, LINES } from '@/lib/labels'
import { sum } from '@/lib/metrics'
import { formatDate, formatMoney } from '@/lib/utils'
import { Card, CardHeader } from '@/components/ui/card'
import { Avatar, EmptyState } from '@/components/ui/misc'
import { LineTag, PolicyStatusBadge } from '@/components/app/bits'
import type { Line } from '@/lib/types'

/** Lines a client of this kind usually adds next, for cross-selling. */
const NEXT_LINE: Record<'personal' | 'business', Line[]> = {
  personal: ['auto', 'home', 'life'],
  business: ['commercial', 'health'],
}

export default function ClientDetail() {
  const { id } = useParams()
  const { scoped: db } = useAppData()
  const client = db.clients.find((c) => c.id === id)
  if (!client)
    return (
      <Card>
        <EmptyState icon={XCircle} title="Client not found" text="It may belong to another team." />
      </Card>
    )

  const policies = db.policies
    .filter((p) => p.client_id === client.id)
    .sort((a, b) => b.written_at.localeCompare(a.written_at))
  const inForce = policies.filter((p) => p.status === 'active' || p.status === 'pending')
  const held = new Set(inForce.map((p) => p.line))
  const gaps = NEXT_LINE[client.kind].filter((l) => !held.has(l))
  const agent = db.users.find((u) => u.id === client.agent_id)
  const carrier = (cid: string) => db.carriers.find((c) => c.id === cid)
  const history = db.leads.filter((l) => l.client_id === client.id)

  return (
    <div>
      <Link to="/clients" className="mb-4 inline-flex items-center gap-1 text-[13px] text-muted hover:text-ink">
        <ArrowLeft className="size-4" /> Clients
      </Link>
      <div className="mb-5 flex flex-col gap-1">
        <h1 className="display metal-text text-[32px] sm:text-[40px]">{client.name}</h1>
        <p className="text-[13px] text-muted">
          {client.kind === 'business' ? 'Business client' : 'Personal client'} since {formatDate(client.since)}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-4">
          <div className="grid grid-cols-3 gap-3">
            {[
              ['In force', formatMoney(sum(inForce.map((p) => p.premium)))],
              ['Policies', String(inForce.length)],
              ['Lines', String(held.size)],
            ].map(([k, v]) => (
              <Card key={k} className="min-w-0 p-4">
                <p className="truncate text-[12px] text-muted">{k}</p>
                <p className="num mt-1 truncate text-[20px] font-semibold tracking-[-0.02em]">{v}</p>
              </Card>
            ))}
          </div>

          <Card>
            <CardHeader title="Policies" description={`${policies.length} on record`} />
            <ul className="divide-y divide-line-2 border-t border-line-2">
              {policies.map((p) => {
                const c = carrier(p.carrier_id)
                return (
                  <li
                    key={p.id}
                    className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 px-5 py-3 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_150px_96px] sm:items-center"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-mono text-[12.5px] text-ink-2">{p.number}</span>
                      <LineTag line={p.line} />
                    </span>
                    <span className="justify-self-end sm:order-last sm:justify-self-end">
                      <PolicyStatusBadge status={p.status} />
                    </span>
                    <span className="flex min-w-0 items-center gap-2 text-[13px]">
                      <span className="size-2.5 shrink-0 rounded-sm" style={{ background: c?.color }} />
                      <span className="truncate">{c?.name}</span>
                    </span>
                    <span className="num text-[13px] sm:text-right">
                      <span className="font-semibold">{formatMoney(p.premium)}</span>
                      <span className="block whitespace-nowrap text-[11.5px] text-muted">
                        renews {formatDate(p.renews_at)}
                      </span>
                    </span>
                  </li>
                )
              })}
            </ul>
          </Card>
        </div>

        <div className="min-w-0 space-y-4">
          {gaps.length > 0 && (
            <Card className="border-accent/40 bg-accent-bg p-5">
              <p className="flex items-center gap-2 text-[13px] font-semibold">
                <Lightbulb className="size-4 text-accent" /> Cross-sell idea
              </p>
              <p className="mt-1.5 text-[13px] text-ink-2">
                {client.name.split(' ')[0]} has no {gaps.map((g) => LINE_LABEL[g].toLowerCase()).join(' or ')} policy
                with the agency. Bundled clients stay longer and cost less to keep.
              </p>
            </Card>
          )}
          <Card className="p-5">
            <p className="mb-3 text-[13px] font-semibold">Contact</p>
            <div className="space-y-2.5 text-[13px]">
              <p className="flex min-w-0 items-center gap-2.5">
                <Phone className="size-4 shrink-0 text-faint" /> <span className="truncate">{client.phone}</span>
              </p>
              <p className="flex min-w-0 items-center gap-2.5">
                <Mail className="size-4 shrink-0 text-faint" /> <span className="truncate">{client.email}</span>
              </p>
              <p className="flex min-w-0 items-center gap-2.5">
                <MapPin className="size-4 shrink-0 text-faint" /> <span className="truncate">{client.city}</span>
              </p>
            </div>
            {agent && (
              <div className="mt-4 flex items-center gap-2.5 border-t border-line-2 pt-4 text-[13px]">
                <Avatar name={agent.full_name} size={28} />
                <span>
                  <span className="block font-medium">{agent.full_name}</span>
                  <span className="text-[12px] text-muted">Account agent</span>
                </span>
              </div>
            )}
          </Card>
          <Card className="p-5">
            <p className="mb-3 text-[13px] font-semibold">Coverage map</p>
            <div className="flex flex-wrap gap-1.5">
              {LINES.map((l) => (
                <span
                  key={l}
                  className={
                    held.has(l)
                      ? 'btn-metal inline-flex items-center gap-1 rounded-full px-3 py-1 text-[12px] font-semibold'
                      : 'inline-flex items-center rounded-full px-3 py-1 text-[12px] font-medium text-faint ring-1 ring-line'
                  }
                >
                  {held.has(l) && <Check className="size-3" />}
                  {LINE_LABEL[l]}
                </span>
              ))}
            </div>
            {history.length > 0 && (
              <p className="mt-3 text-[12px] text-muted">
                Came in as a lead:{' '}
                {history.map((l) => (
                  <Link key={l.id} to={`/leads/${l.id}`} className="font-medium text-brand-ink hover:underline">
                    {LINE_LABEL[l.line]}
                  </Link>
                ))}
              </p>
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}
