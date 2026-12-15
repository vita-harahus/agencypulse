import { differenceInCalendarDays, parseISO } from 'date-fns'
import { renewalsDue, overdueFollowUps, staleLeads } from './metrics'
import { OPEN_STAGES } from './labels'
import type { Db } from './types'

export type Trigger = 'renewal_due' | 'lead_stale' | 'followup_overdue' | 'big_lead' | 'single_line'
export type Action = 'task' | 'email' | 'notify' | 'escalate'

export interface Rule {
  id: string
  name: string
  trigger: Trigger
  /** Days for time triggers, dollars for the premium trigger. */
  param: number
  action: Action
  enabled: boolean
}

export interface Match {
  id: string
  title: string
  detail: string
  href: string
  value: number
}

export const TRIGGERS: Record<Trigger, { label: string; unit: 'days' | 'usd'; describe: (n: number) => string }> = {
  renewal_due: {
    label: 'Policy renews soon',
    unit: 'days',
    describe: (n) => `An active policy renews within ${n} days`,
  },
  lead_stale: {
    label: 'Lead goes quiet',
    unit: 'days',
    describe: (n) => `An open lead has had no update for ${n} days`,
  },
  followup_overdue: {
    label: 'Follow-up is late',
    unit: 'days',
    describe: (n) => `A planned follow-up is more than ${n} days late`,
  },
  big_lead: {
    label: 'Big lead arrives',
    unit: 'usd',
    describe: (n) => `An open lead is worth over $${n.toLocaleString('en-US')} a year`,
  },
  single_line: {
    label: 'Client has one line',
    unit: 'days',
    describe: (n) => `A client with one line has been with us over ${n} days`,
  },
}

export const ACTIONS: Record<Action, { label: string; describe: string }> = {
  task: { label: 'Create a task', describe: 'Add a task for the owning agent' },
  email: { label: 'Draft an email', describe: 'Prepare an email for the agent to review and send' },
  notify: { label: 'Notify team lead', describe: 'Ping the team lead in the daily digest' },
  escalate: { label: 'Escalate to owner', describe: 'Flag it on the owner’s dashboard' },
}

export const DEFAULT_RULES: Rule[] = [
  { id: 'r_renew', name: 'Renewal outreach', trigger: 'renewal_due', param: 45, action: 'email', enabled: true },
  { id: 'r_stale', name: 'Revive quiet leads', trigger: 'lead_stale', param: 10, action: 'task', enabled: true },
  {
    id: 'r_late',
    name: 'Late follow-up alert',
    trigger: 'followup_overdue',
    param: 2,
    action: 'notify',
    enabled: true,
  },
  { id: 'r_big', name: 'Big fish to owner', trigger: 'big_lead', param: 15000, action: 'escalate', enabled: false },
  {
    id: 'r_cross',
    name: 'Cross-sell a second line',
    trigger: 'single_line',
    param: 180,
    action: 'task',
    enabled: false,
  },
]

/** What a rule would act on today, so the agency sees the effect before turning it on. */
export function matchRule(db: Db, now: Date, rule: Rule): Match[] {
  const client = (id: string) => db.clients.find((c) => c.id === id)
  switch (rule.trigger) {
    case 'renewal_due':
      return renewalsDue(db.policies, now, rule.param).map((p) => ({
        id: p.id,
        title: client(p.client_id)?.name ?? p.number,
        detail: `Renews in ${differenceInCalendarDays(parseISO(p.renews_at), now)} days`,
        href: `/clients/${p.client_id}`,
        value: p.premium,
      }))
    case 'lead_stale':
      return staleLeads(db.leads, now, rule.param).map((l) => ({
        id: l.id,
        title: l.name,
        detail: `Quiet for ${differenceInCalendarDays(now, parseISO(l.updated_at))} days`,
        href: `/leads/${l.id}`,
        value: l.est_premium,
      }))
    case 'followup_overdue':
      return overdueFollowUps(db.leads, now)
        .filter((l) => differenceInCalendarDays(now, parseISO(l.next_step_at!)) > rule.param)
        .map((l) => ({
          id: l.id,
          title: l.name,
          detail: `${differenceInCalendarDays(now, parseISO(l.next_step_at!))} days late`,
          href: `/leads/${l.id}`,
          value: l.est_premium,
        }))
    case 'big_lead':
      return db.leads
        .filter((l) => OPEN_STAGES.includes(l.stage) && l.est_premium > rule.param)
        .map((l) => ({
          id: l.id,
          title: l.name,
          detail: l.company ?? 'Personal',
          href: `/leads/${l.id}`,
          value: l.est_premium,
        }))
    case 'single_line':
      return db.clients
        .filter((c) => differenceInCalendarDays(now, parseISO(c.since)) > rule.param)
        .map((c) => ({ c, ps: db.policies.filter((p) => p.client_id === c.id && p.status === 'active') }))
        .filter(({ ps }) => new Set(ps.map((p) => p.line)).size === 1)
        .map(({ c, ps }) => ({
          id: c.id,
          title: c.name,
          detail: 'One line with us',
          href: `/clients/${c.id}`,
          value: ps.reduce((s, p) => s + p.premium, 0),
        }))
  }
}
