import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  AlertTriangle,
  Check,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  PhoneCall,
  Sparkles,
  Trophy,
  XCircle,
} from 'lucide-react'
import { format } from 'date-fns'
import { toast } from 'sonner'
import { useAppData, useMe } from '@/store/AppData'
import { can } from '@/lib/scope'
import { leadBrief } from '@/lib/insights'
import { LINE_LABEL, OPEN_STAGES, SOURCE_LABEL, STAGE_LABEL, STAGES } from '@/lib/labels'
import type { LeadNote, Stage } from '@/lib/types'
import { cn, formatDate, formatMoney, timeAgo } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Card, CardHeader } from '@/components/ui/card'
import { Dialog } from '@/components/ui/dialog'
import { Field, Input, Select, Textarea } from '@/components/ui/field'
import { Avatar, EmptyState } from '@/components/ui/misc'
import { LineTag, StageBadge } from '@/components/app/bits'

const NOTE_ICON: Record<LeadNote['kind'], typeof Mail> = {
  note: MessageSquare,
  call: PhoneCall,
  email: Mail,
  stage: Check,
}

const LOST_REASONS = [
  'Price too high',
  'Stayed with current carrier',
  'No response',
  'Bought elsewhere',
  'Not eligible',
]

export default function LeadDetail() {
  const { id } = useParams()
  const me = useMe()
  const { scoped: db, now, moveLead, addNote, updateLead, winLead } = useAppData()
  const lead = db.leads.find((l) => l.id === id)
  const [text, setText] = useState('')
  const [kind, setKind] = useState<LeadNote['kind']>('call')
  const [lostOpen, setLostOpen] = useState(false)
  const [reason, setReason] = useState(LOST_REASONS[0])
  const [winOpen, setWinOpen] = useState(false)
  const [carrier, setCarrier] = useState('')
  const [premium, setPremium] = useState('')

  if (!lead)
    return (
      <Card>
        <EmptyState
          icon={XCircle}
          title="Lead not found"
          text="It may belong to another team, or the demo data was reset."
          action={
            <Link to="/pipeline" className="text-[13px] font-medium text-brand">
              Back to pipeline
            </Link>
          }
        />
      </Card>
    )

  const brief = leadBrief(db, lead, now)
  const carriers = db.carriers.filter((c) => c.lines.includes(lead.line))
  const agents = db.users.filter((u) => u.role === 'agent')
  const open = OPEN_STAGES.includes(lead.stage)
  const run = (fn: () => void, ok: string) => {
    try {
      fn()
      toast.success(ok)
    } catch (e) {
      toast.error((e as Error).message)
    }
  }
  const pickStage = (s: Stage) => {
    if (s === lead.stage) return
    if (s === 'lost') return setLostOpen(true)
    if (s === 'won') {
      setCarrier(carriers[0]?.id ?? '')
      setPremium(String(lead.est_premium))
      return setWinOpen(true)
    }
    run(() => moveLead(lead.id, s), `Moved to ${STAGE_LABEL[s]}`)
  }
  const author = (uid: string) => db.users.find((u) => u.id === uid)?.full_name ?? 'Someone'

  return (
    <div>
      <Link to="/pipeline" className="mb-4 inline-flex items-center gap-1 text-[13px] text-muted hover:text-ink">
        <ArrowLeft className="size-4" /> Pipeline
      </Link>

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-[22px] font-semibold tracking-[-0.02em] sm:text-2xl">
              {lead.company ?? lead.name}
            </h1>
            <StageBadge stage={lead.stage} />
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted">
            {lead.company && <span>{lead.name}</span>}
            <LineTag line={lead.line} />
            <span className="num font-semibold text-ink">{formatMoney(lead.est_premium)} / year</span>
          </p>
        </div>
        {open && (
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setLostOpen(true)}>
              <XCircle /> Mark lost
            </Button>
            <Button onClick={() => pickStage('won')}>
              <Trophy /> Mark won
            </Button>
          </div>
        )}
      </div>

      {/* Stage path: wraps into two rows on phones instead of scrolling sideways. */}
      <ol className="mb-5 grid grid-cols-3 gap-1.5 sm:grid-cols-6">
        {STAGES.map((s, i) => {
          const idx = STAGES.indexOf(lead.stage)
          const done = lead.stage !== 'lost' && i < idx && s !== 'lost'
          const current = s === lead.stage
          return (
            <li key={s}>
              <button
                disabled={!open && !current}
                onClick={() => pickStage(s)}
                className={cn(
                  'flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border text-[12.5px] font-medium transition',
                  current && s === 'lost' && 'border-st-lost bg-st-lost text-white',
                  current && s !== 'lost' && 'border-brand bg-brand text-white',
                  done && 'border-brand-100 bg-brand-50 text-brand',
                  !current && !done && 'border-line bg-surface text-ink-2 enabled:hover:border-faint',
                  'disabled:cursor-default',
                )}
              >
                {done && <Check className="size-3.5" />}
                {STAGE_LABEL[s]}
              </button>
            </li>
          )
        })}
      </ol>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-4">
          <Card className="overflow-hidden">
            <div className="flex items-center gap-2 border-b border-line-2 bg-[linear-gradient(120deg,#ECFAF7,#FFF6E5)] px-5 py-3">
              <Sparkles className="size-4 text-brand" />
              <p className="text-[13px] font-semibold">Lead brief</p>
              <span className="ml-auto text-[11px] text-muted">Built from notes and dates</span>
            </div>
            <div className="space-y-3 px-5 py-4">
              <p className="text-[14.5px] font-medium leading-snug">{brief.headline}</p>
              <ul className="space-y-1 text-[13px] text-ink-2">
                {brief.facts.map((f) => (
                  <li key={f} className="flex gap-2">
                    <span className="mt-2 size-1 shrink-0 rounded-full bg-faint" />
                    {f}
                  </li>
                ))}
              </ul>
              {brief.risk && (
                <p className="flex items-start gap-2 rounded-lg bg-accent-bg px-3 py-2 text-[13px] text-ink-2">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-accent" /> {brief.risk}
                </p>
              )}
              {brief.suggestion && (
                <p className="text-[13px]">
                  <span className="font-semibold text-brand">Next best step: </span>
                  {brief.suggestion}
                </p>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title="Activity" description={`${lead.notes.length} entries`} />
            <form
              className="mx-5 mb-4 rounded-xl border border-line bg-canvas p-3"
              onSubmit={(e) => {
                e.preventDefault()
                if (!text.trim()) return
                run(() => addNote(lead.id, text, kind), 'Logged')
                setText('')
              }}
            >
              <Textarea
                rows={2}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="What happened? e.g. Called, they want a quote with roadside assistance"
                aria-label="New activity"
              />
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {(['call', 'email', 'note'] as const).map((k) => {
                  const Icon = NOTE_ICON[k]
                  return (
                    <button
                      type="button"
                      key={k}
                      onClick={() => setKind(k)}
                      className={cn(
                        'inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-[12.5px] font-medium capitalize',
                        kind === k ? 'bg-night text-white' : 'bg-surface text-ink-2 ring-1 ring-line',
                      )}
                    >
                      <Icon className="size-3.5" /> {k}
                    </button>
                  )
                })}
                <Button type="submit" size="sm" className="ml-auto" disabled={!text.trim()}>
                  Log it
                </Button>
              </div>
            </form>
            <ol className="relative mx-5 mb-5 space-y-4 border-l border-line pl-5">
              {[...lead.notes].reverse().map((n) => {
                const Icon = NOTE_ICON[n.kind]
                return (
                  <li key={n.id} className="relative">
                    <span
                      className={cn(
                        'absolute -left-[31px] top-0 flex size-5 items-center justify-center rounded-full ring-4 ring-surface',
                        n.kind === 'stage' ? 'bg-brand text-white' : 'bg-line-2 text-muted',
                      )}
                    >
                      <Icon className="size-3" />
                    </span>
                    <p className={cn('text-[13.5px]', n.kind === 'stage' && 'font-medium')}>{n.text}</p>
                    <p className="mt-0.5 text-[12px] text-faint">
                      {author(n.author_id)} · {timeAgo(n.at)}
                    </p>
                  </li>
                )
              })}
            </ol>
          </Card>
        </div>

        <div className="min-w-0 space-y-4">
          {open && (
            <Card className="p-5">
              <p className="mb-3 text-[13px] font-semibold">Next step</p>
              <form
                className="space-y-2.5"
                onSubmit={(e) => {
                  e.preventDefault()
                  const fd = new FormData(e.currentTarget)
                  run(
                    () =>
                      updateLead(lead.id, {
                        next_step: String(fd.get('step') || '').trim() || null,
                        next_step_at: String(fd.get('at') || '') || null,
                      }),
                    'Next step saved',
                  )
                }}
              >
                <Input
                  name="step"
                  defaultValue={lead.next_step ?? ''}
                  placeholder="e.g. Send revised quote"
                  aria-label="Next step"
                />
                <div className="flex gap-2">
                  <Input
                    name="at"
                    type="date"
                    defaultValue={lead.next_step_at ?? ''}
                    aria-label="Due date"
                    className="min-w-0"
                  />
                  <Button type="submit" variant="secondary">
                    Save
                  </Button>
                </div>
              </form>
            </Card>
          )}

          <Card className="p-5">
            <p className="mb-3 text-[13px] font-semibold">Details</p>
            <dl className="space-y-2.5 text-[13px]">
              {[
                [Phone, lead.phone],
                [Mail, lead.email],
                [MapPin, lead.city],
              ].map(([Icon, v]) => {
                const I = Icon as typeof Phone
                return (
                  <div key={String(v)} className="flex min-w-0 items-center gap-2.5">
                    <I className="size-4 shrink-0 text-faint" />
                    <span className="truncate">{v as string}</span>
                  </div>
                )
              })}
            </dl>
            <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-line-2 pt-4 text-[12.5px]">
              <div>
                <dt className="text-muted">Source</dt>
                <dd className="font-medium">{SOURCE_LABEL[lead.source]}</dd>
              </div>
              <div>
                <dt className="text-muted">Line</dt>
                <dd className="font-medium">{LINE_LABEL[lead.line]}</dd>
              </div>
              <div>
                <dt className="text-muted">Created</dt>
                <dd className="font-medium">{formatDate(lead.created_at)}</dd>
              </div>
              <div>
                <dt className="text-muted">Updated</dt>
                <dd className="font-medium">{timeAgo(lead.updated_at)}</dd>
              </div>
            </dl>
            {lead.client_id && (
              <Link
                to={`/clients/${lead.client_id}`}
                className="mt-4 block rounded-lg bg-brand-50 px-3 py-2 text-[13px] font-medium text-brand"
              >
                Open client record →
              </Link>
            )}
          </Card>

          <Card className="p-5">
            <p className="mb-3 text-[13px] font-semibold">Owner</p>
            {can.reassignLeads(me.role) && open ? (
              <Select
                value={lead.agent_id}
                aria-label="Assigned agent"
                onChange={(e) =>
                  run(
                    () => updateLead(lead.id, { agent_id: e.target.value }),
                    `Reassigned to ${author(e.target.value)}`,
                  )
                }
              >
                {agents.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.full_name}
                  </option>
                ))}
              </Select>
            ) : (
              <div className="flex items-center gap-2.5 text-[13.5px]">
                <Avatar name={author(lead.agent_id)} size={28} /> {author(lead.agent_id)}
              </div>
            )}
          </Card>
        </div>
      </div>

      <Dialog
        open={lostOpen}
        onOpenChange={setLostOpen}
        title="Mark this lead as lost"
        description="The reason feeds the win and loss report on the dashboard."
        footer={
          <>
            <Button variant="secondary" onClick={() => setLostOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                run(() => moveLead(lead.id, 'lost', reason), 'Marked as lost')
                setLostOpen(false)
              }}
            >
              Mark lost
            </Button>
          </>
        }
      >
        <Field label="Reason">
          <Select value={reason} onChange={(e) => setReason(e.target.value)}>
            {LOST_REASONS.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </Select>
        </Field>
      </Dialog>

      <Dialog
        open={winOpen}
        onOpenChange={setWinOpen}
        title="Close the deal"
        description="This creates the client and a pending policy, and the dashboard updates straight away."
        footer={
          <>
            <Button variant="secondary" onClick={() => setWinOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                try {
                  const p = winLead(lead.id, carrier, Number(premium))
                  toast.success(`Won! Policy ${p.number} created`)
                  setWinOpen(false)
                } catch (e) {
                  toast.error((e as Error).message)
                }
              }}
            >
              <Trophy /> Create client and policy
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Carrier">
            <Select value={carrier} onChange={(e) => setCarrier(e.target.value)}>
              {carriers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Annual premium, USD">
            <Input type="number" min={1} value={premium} onChange={(e) => setPremium(e.target.value)} />
          </Field>
          <p className="text-[12px] text-muted">
            Starts {format(now, 'MMM d, yyyy')} · renews {format(now, 'MMM d')}{' '}
            {lead.line === 'life' ? 'in 10 years' : 'next year'}
          </p>
        </div>
      </Dialog>
    </div>
  )
}
