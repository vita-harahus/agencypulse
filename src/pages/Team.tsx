import { useState } from 'react'
import { addMonths, format, startOfMonth } from 'date-fns'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { toast } from 'sonner'
import { useAppData, useMe } from '@/store/AppData'
import { can } from '@/lib/scope'
import { conversion, goalFor, monthRange, pipeline, writtenPremium } from '@/lib/metrics'
import type { User } from '@/lib/types'
import { cn, formatCompactMoney, formatMoney, formatPct } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/field'
import { Avatar } from '@/components/ui/misc'
import { PageHeader } from '@/components/layout/AppShell'
import { Progress } from '@/components/app/bits'

export default function Team() {
  const me = useMe()
  const { scoped: db, now } = useAppData()
  const [month, setMonth] = useState(() => startOfMonth(now))
  const isPast = month < startOfMonth(now)
  const teams = db.teams.filter((t) => me.role === 'owner' || t.id === me.team_id)

  return (
    <div>
      <PageHeader
        title="Team & goals"
        description="Set a monthly premium goal for each agent. Progress shows on their own dashboard."
        actions={
          <div className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface p-0.5 shadow-card">
            <button
              className="rounded-md p-1.5 hover:bg-line-2"
              aria-label="Previous month"
              onClick={() => setMonth((m) => addMonths(m, -1))}
            >
              <ChevronLeft className="size-4" />
            </button>
            <span className="w-[120px] text-center text-[13px] font-semibold">{format(month, 'MMMM yyyy')}</span>
            <button
              className="rounded-md p-1.5 hover:bg-line-2 disabled:opacity-30"
              aria-label="Next month"
              disabled={month >= addMonths(startOfMonth(now), 2)}
              onClick={() => setMonth((m) => addMonths(m, 1))}
            >
              <ChevronRight className="size-4" />
            </button>
          </div>
        }
      />
      <div className="space-y-6">
        {teams.map((t) => {
          const agents = db.users.filter((u) => u.team_id === t.id && u.role === 'agent')
          const lead = db.users.find((u) => u.id === t.manager_id)
          const premium = agents.reduce(
            (s, a) =>
              s +
              writtenPremium(
                db.policies.filter((p) => p.agent_id === a.id),
                monthRange(month),
              ).premium,
            0,
          )
          const goal = agents.reduce((s, a) => s + (goalFor(db, a.id, month)?.premium ?? 0), 0)
          return (
            <section key={t.id}>
              <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 className="text-[16px] font-semibold">{t.name}</h2>
                  <p className="text-[12.5px] text-muted">Led by {lead?.full_name}</p>
                </div>
                <p className="text-[13px] text-ink-2">
                  <span className="num font-semibold">{formatMoney(premium)}</span>
                  {goal > 0 && (
                    <span className="text-muted">
                      {' '}
                      of {formatMoney(goal)} · {formatPct(premium / goal)}
                    </span>
                  )}
                </p>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-3">
                {agents.map((a) => (
                  <AgentGoal
                    key={`${a.id}-${format(month, 'yyyy-MM')}`}
                    agent={a}
                    month={month}
                    readOnly={isPast || !can.setGoals(me.role)}
                  />
                ))}
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}

function AgentGoal({ agent, month, readOnly }: { agent: User; month: Date; readOnly: boolean }) {
  const { scoped: db, now, setGoal } = useAppData()
  const goal = goalFor(db, agent.id, month)
  const [premium, setPremium] = useState(goal ? String(goal.premium) : '')
  const [policies, setPolicies] = useState(goal ? String(goal.policies) : '')
  const w = writtenPremium(
    db.policies.filter((p) => p.agent_id === agent.id),
    monthRange(month),
  )
  const leads = db.leads.filter((l) => l.agent_id === agent.id)
  const conv = conversion(leads, now)
  const pipe = pipeline(leads)
  const progress = goal?.premium ? w.premium / goal.premium : 0
  const dirty = premium !== (goal ? String(goal.premium) : '') || policies !== (goal ? String(goal.policies) : '')

  return (
    <Card className="min-w-0 p-4">
      <div className="flex items-center gap-3">
        <Avatar name={agent.full_name} size={36} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px] font-semibold">{agent.full_name}</p>
          <p className="truncate text-[12px] text-muted">{agent.title}</p>
        </div>
        <p className="num text-right text-[14px] font-semibold">{formatMoney(w.premium)}</p>
      </div>
      <Progress value={progress} className="mt-3" tone={progress >= 1 ? 'brand' : 'accent'} />
      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        {[
          ['Policies', `${w.count}${goal ? ` / ${goal.policies}` : ''}`],
          ['Win rate', formatPct(conv.rate)],
          ['Pipeline', formatCompactMoney(pipe.weightedValue)],
        ].map(([k, v]) => (
          <div key={k} className="rounded-lg bg-canvas px-1 py-2">
            <p className="text-[11px] text-muted">{k}</p>
            <p className="num text-[13px] font-semibold">{v}</p>
          </div>
        ))}
      </div>
      {readOnly ? (
        <p className={cn('mt-3 text-[12.5px]', goal ? 'text-ink-2' : 'text-muted')}>
          {goal ? `Goal ${formatMoney(goal.premium)}, ${goal.policies} policies` : 'No goal for this month'}
        </p>
      ) : (
        <>
          <p className="mt-3 grid grid-cols-[minmax(0,1fr)_80px_auto] gap-2 text-[11.5px] text-muted">
            <span>Monthly premium goal, $</span>
            <span>Policies</span>
            <span className="w-[62px]" />
          </p>
          <form
            className="mt-1 grid grid-cols-[minmax(0,1fr)_80px_auto] gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              try {
                setGoal({
                  agent_id: agent.id,
                  month: format(month, 'yyyy-MM-01'),
                  premium: Number(premium) || 0,
                  policies: Number(policies) || 0,
                })
                toast.success(`Goal saved for ${agent.full_name.split(' ')[0]}`)
              } catch (err) {
                toast.error((err as Error).message)
              }
            }}
          >
            <Input
              type="number"
              min={0}
              step={500}
              value={premium}
              onChange={(e) => setPremium(e.target.value)}
              placeholder="Premium goal"
              aria-label={`Premium goal for ${agent.full_name}`}
            />
            <Input
              type="number"
              min={0}
              value={policies}
              onChange={(e) => setPolicies(e.target.value)}
              placeholder="Policies"
              aria-label={`Policy goal for ${agent.full_name}`}
            />
            <Button type="submit" variant="secondary" disabled={!dirty}>
              Save
            </Button>
          </form>
        </>
      )}
    </Card>
  )
}
