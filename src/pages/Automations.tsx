import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDown, ArrowRight, Bolt, ChevronDown, History, Play, Plus, RotateCcw, Trash2, Zap } from 'lucide-react'
import { toast } from 'sonner'
import { format, parseISO } from 'date-fns'
import { useAppData } from '@/store/AppData'
import { ACTIONS, TRIGGERS, matchRule, type Action, type Rule, type Trigger } from '@/lib/automations'
import { useRules } from '@/lib/useRules'
import { sum } from '@/lib/metrics'
import { cn, formatCompactMoney, formatMoney, uid } from '@/lib/utils'
import { Card, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input, Select } from '@/components/ui/field'
import { PageHeader } from '@/components/layout/AppShell'
import { Kpi } from '@/components/app/bits'

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={cn(
        'relative h-6 w-11 shrink-0 rounded-full ring-1 transition-colors',
        on ? 'bg-[image:var(--metal-soft)] ring-transparent' : 'bg-canvas ring-line',
      )}
    >
      <span
        className={cn(
          'absolute top-1 left-1 size-4 rounded-full shadow transition-transform',
          on ? 'translate-x-5 bg-on-brand' : 'bg-faint',
        )}
      />
    </button>
  )
}

function RuleCard({
  rule,
  onChange,
  onRemove,
}: {
  rule: Rule
  onChange: (patch: Partial<Rule>) => void
  onRemove: () => void
}) {
  const { scoped: db, now } = useAppData()
  const [open, setOpen] = useState(false)
  const matches = useMemo(() => matchRule(db, now, rule), [db, now, rule])
  const t = TRIGGERS[rule.trigger]
  const value = sum(matches.map((m) => m.value))

  return (
    <Card className={cn('min-w-0 p-4 transition-opacity sm:p-5', !rule.enabled && 'opacity-70')}>
      <div className="flex items-center gap-3">
        <span
          className={cn(
            'inline-flex size-9 shrink-0 items-center justify-center rounded-xl',
            rule.enabled ? 'btn-metal' : 'bg-canvas text-muted ring-1 ring-line',
          )}
        >
          <Zap className="size-4" />
        </span>
        <input
          value={rule.name}
          onChange={(e) => onChange({ name: e.target.value })}
          aria-label="Rule name"
          className="min-w-0 flex-1 truncate bg-transparent text-[15px] font-semibold tracking-[-0.015em] outline-none focus:underline"
        />
        <Toggle on={rule.enabled} onChange={(v) => onChange({ enabled: v })} label="Turn rule on or off" />
      </div>

      <div className="mt-4 flex flex-col items-stretch gap-2 md:flex-row md:items-center">
        <div className="min-w-0 flex-1 rounded-xl bg-canvas p-3 ring-1 ring-line">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">When</p>
          <div className="mt-2 grid grid-cols-[minmax(0,1fr)_96px] gap-2">
            <Select
              value={rule.trigger}
              aria-label="Trigger"
              onChange={(e) => onChange({ trigger: e.target.value as Trigger })}
            >
              {Object.entries(TRIGGERS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </Select>
            <Input
              type="number"
              min={t.unit === 'usd' ? 1000 : 0}
              step={t.unit === 'usd' ? 1000 : 1}
              value={rule.param}
              aria-label={t.unit === 'usd' ? 'Premium over' : 'Days'}
              onChange={(e) => onChange({ param: Math.max(0, Number(e.target.value) || 0) })}
            />
          </div>
          <p className="mt-2 text-[12px] text-muted">{t.describe(rule.param)}</p>
        </div>
        <span className="flex justify-center text-faint" aria-hidden>
          <ArrowDown className="size-4 md:hidden" />
          <ArrowRight className="hidden size-4 md:block" />
        </span>
        <div className="min-w-0 flex-1 rounded-xl bg-canvas p-3 ring-1 ring-line">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">Then</p>
          <Select
            className="mt-2"
            value={rule.action}
            aria-label="Action"
            onChange={(e) => onChange({ action: e.target.value as Action })}
          >
            {Object.entries(ACTIONS).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </Select>
          <p className="mt-2 text-[12px] text-muted">{ACTIONS[rule.action].describe}</p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 text-[13px] text-ink-2 hover:text-ink"
          aria-expanded={open}
        >
          <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} />
          Would act on <b className="num text-ink">{matches.length}</b> today
          {value > 0 && <span className="text-muted">· {formatCompactMoney(value)}</span>}
        </button>
        <Button variant="ghost" size="sm" onClick={onRemove} aria-label="Delete rule">
          <Trash2 />
        </Button>
      </div>

      {open && (
        <ul className="mt-2 max-h-64 divide-y divide-line-2 overflow-y-auto rounded-xl ring-1 ring-line scrollbar-thin">
          {matches.length === 0 && <li className="px-3 py-3 text-[13px] text-muted">Nothing matches right now.</li>}
          {matches.slice(0, 25).map((m) => (
            <li key={m.id}>
              <Link
                to={m.href}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-3 py-2 hover:bg-canvas"
              >
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-medium">{m.title}</span>
                  <span className="block truncate text-[12px] text-muted">{m.detail}</span>
                </span>
                <span className="num text-[13px] font-semibold">{formatMoney(m.value)}</span>
              </Link>
            </li>
          ))}
          {matches.length > 25 && <li className="px-3 py-2 text-[12px] text-muted">And {matches.length - 25} more</li>}
        </ul>
      )}
    </Card>
  )
}

export default function Automations() {
  const { scoped: db, now } = useAppData()
  const { rules, setRules, log, addLog, reset } = useRules()

  const live = useMemo(
    () => rules.filter((r) => r.enabled).map((r) => ({ r, m: matchRule(db, now, r) })),
    [rules, db, now],
  )
  const touched = new Set(live.flatMap((x) => x.m.map((m) => m.id)))
  const touchedValue = sum(live.flatMap((x) => x.m.map((m) => m.value)))

  const update = (id: string, patch: Partial<Rule>) =>
    setRules((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)))
  const add = () =>
    setRules((rs) => [
      ...rs,
      { id: uid('r'), name: 'New rule', trigger: 'lead_stale', param: 7, action: 'task', enabled: false },
    ])
  const runNow = () => {
    if (live.length === 0) {
      toast('Turn on at least one rule first.')
      return
    }
    const at = new Date().toISOString()
    addLog(
      live.map(({ r, m }) => ({
        at,
        rule: r.name,
        action: r.action,
        count: m.length,
        value: sum(m.map((x) => x.value)),
      })),
    )
    toast.success(`Ran ${live.length} rules on ${touched.size} records`)
  }

  return (
    <div>
      <PageHeader
        title="Automations"
        description="Rules that watch the book for you. See what each one would touch before you switch it on."
        actions={
          <>
            <Button variant="secondary" onClick={add}>
              <Plus />
              New rule
            </Button>
            <Button onClick={runNow}>
              <Play />
              Run now
            </Button>
          </>
        }
      />

      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Kpi label="Rules on" value={`${live.length}/${rules.length}`} icon={<Bolt className="size-4" />} />
        <Kpi label="Records in play today" value={String(touched.size)} />
        <Kpi label="Premium they cover" value={formatCompactMoney(touchedValue)} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-3">
          {rules.map((r) => (
            <RuleCard
              key={r.id}
              rule={r}
              onChange={(p) => update(r.id, p)}
              onRemove={() => setRules((rs) => rs.filter((x) => x.id !== r.id))}
            />
          ))}
        </div>

        <div className="min-w-0 space-y-4">
          <Card>
            <CardHeader
              title="Run history"
              action={
                <Button variant="ghost" size="sm" onClick={reset} aria-label="Reset rules and history">
                  <RotateCcw />
                </Button>
              }
            />
            {log.length === 0 ? (
              <p className="flex items-center gap-2 px-5 pb-5 text-[13px] text-muted">
                <History className="size-4" />
                No runs yet. Press Run now.
              </p>
            ) : (
              <ul className="max-h-[420px] space-y-3 overflow-y-auto px-5 pb-5 scrollbar-thin">
                {log.map((e, i) => (
                  <li key={`${e.at}-${i}`} className="min-w-0 text-[13px]">
                    <p className="flex items-center justify-between gap-2">
                      <span className="truncate font-medium">{e.rule}</span>
                      <span className="num shrink-0 text-[12px] text-muted">{format(parseISO(e.at), 'HH:mm')}</span>
                    </p>
                    <p className="truncate text-[12px] text-muted">
                      {ACTIONS[e.action].label} × {e.count} · {formatCompactMoney(e.value)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card className="p-5">
            <h3 className="text-[15px] font-semibold tracking-[-0.015em]">How rules run</h3>
            <p className="mt-2 text-[13px] leading-relaxed text-ink-2">
              In this demo, rules run when you press Run now. In production they would run every morning, and each agent
              only acts on their own book.
            </p>
          </Card>
        </div>
      </div>
    </div>
  )
}
