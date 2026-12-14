import { addDays, endOfMonth, format, isWithinInterval, parseISO, startOfMonth, subDays, subMonths } from 'date-fns'
import { OPEN_STAGES, STAGE_WEIGHT, STAGES } from './labels'
import type { Db, Lead, Line, Policy, Stage } from './types'

export interface Range {
  start: Date
  end: Date
}

export const monthRange = (d: Date): Range => ({ start: startOfMonth(d), end: endOfMonth(d) })

const inRange = (isoDate: string, r: Range) => isWithinInterval(parseISO(isoDate), r)
const sold = (p: Policy) => p.status !== 'cancelled'

export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)

/** Premium sold in a range: the number every insurance owner looks at first. */
export function writtenPremium(policies: Policy[], r: Range) {
  const ps = policies.filter((p) => sold(p) && inRange(p.written_at, r))
  return { premium: sum(ps.map((p) => p.premium)), count: ps.length, policies: ps }
}

/** The same days of the previous month, for a fair "vs last month" comparison. */
export function sameDaysLastMonth(now: Date): Range {
  const start = startOfMonth(subMonths(now, 1))
  const end = new Date(Math.min(endOfMonth(start).getTime(), addDays(start, now.getDate() - 1).setHours(23, 59, 59)))
  return { start, end }
}

export function monthlyTrend(policies: Policy[], now: Date, months = 12) {
  return Array.from({ length: months }, (_, i) => {
    const d = subMonths(now, months - 1 - i)
    const r = monthRange(d)
    const w = writtenPremium(policies, r)
    return { month: format(d, 'MMM'), key: format(d, 'yyyy-MM'), premium: w.premium, policies: w.count }
  })
}

export function byCarrier(db: Db, policies: Policy[], r: Range) {
  return db.carriers
    .map((c) => {
      const w = writtenPremium(
        policies.filter((p) => p.carrier_id === c.id),
        r,
      )
      return {
        id: c.id,
        name: c.short,
        color: c.color,
        premium: w.premium,
        count: w.count,
        commission: w.premium * c.commission,
      }
    })
    .filter((x) => x.count > 0)
    .sort((a, b) => b.premium - a.premium)
}

export function byLine(policies: Policy[], r: Range) {
  const out = new Map<Line, number>()
  for (const p of writtenPremium(policies, r).policies) out.set(p.line, (out.get(p.line) ?? 0) + p.premium)
  return [...out.entries()].map(([line, premium]) => ({ line, premium })).sort((a, b) => b.premium - a.premium)
}

export function goalFor(db: Db, agentId: string, now: Date) {
  const key = format(startOfMonth(now), 'yyyy-MM-dd')
  return db.goals.find((g) => g.agent_id === agentId && g.month === key) ?? null
}

/** Agents ranked by premium this month, with goal progress and pace. */
export function leaderboard(db: Db, now: Date) {
  const r = monthRange(now)
  const daysIn = r.end.getDate()
  const elapsed = now.getDate() / daysIn
  return db.users
    .filter((u) => u.role === 'agent')
    .map((u) => {
      const w = writtenPremium(
        db.policies.filter((p) => p.agent_id === u.id),
        r,
      )
      const goal = goalFor(db, u.id, now)
      const progress = goal ? w.premium / goal.premium : null
      const leads = db.leads.filter((l) => l.agent_id === u.id)
      return {
        user: u,
        premium: w.premium,
        policies: w.count,
        goal: goal?.premium ?? null,
        progress,
        /** Above 1 means the agent is ahead of where they should be today. */
        pace: progress === null || elapsed === 0 ? null : progress / elapsed,
        openLeads: leads.filter((l) => OPEN_STAGES.includes(l.stage)).length,
      }
    })
    .sort((a, b) => b.premium - a.premium)
}

export function pipeline(leads: Lead[]) {
  const open = leads.filter((l) => OPEN_STAGES.includes(l.stage))
  const stages = STAGES.map((s) => {
    const ls = leads.filter((l) => l.stage === s)
    return { stage: s, count: ls.length, value: sum(ls.map((l) => l.est_premium)) }
  })
  return {
    stages,
    openCount: open.length,
    openValue: sum(open.map((l) => l.est_premium)),
    weightedValue: Math.round(sum(open.map((l) => l.est_premium * STAGE_WEIGHT[l.stage]))),
  }
}

/** Won out of decided (won + lost) among leads closed in the window. */
export function conversion(leads: Lead[], now: Date, days = 90) {
  const r = { start: subDays(now, days), end: now }
  const decided = leads.filter((l) => (l.stage === 'won' || l.stage === 'lost') && inRange(l.updated_at, r))
  const won = decided.filter((l) => l.stage === 'won').length
  return { won, decided: decided.length, rate: decided.length ? won / decided.length : 0 }
}

export function renewalsDue(policies: Policy[], now: Date, days = 60) {
  const r = { start: now, end: addDays(now, days) }
  return policies
    .filter((p) => p.status === 'active' && inRange(p.renews_at, r))
    .sort((a, b) => a.renews_at.localeCompare(b.renews_at))
}

export function staleLeads(leads: Lead[], now: Date, days = 7) {
  const cutoff = subDays(now, days)
  return leads.filter((l) => OPEN_STAGES.includes(l.stage) && parseISO(l.updated_at) < cutoff)
}

export function overdueFollowUps(leads: Lead[], now: Date) {
  const today = format(now, 'yyyy-MM-dd')
  return leads.filter((l) => OPEN_STAGES.includes(l.stage) && l.next_step_at !== null && l.next_step_at < today)
}

export function stageCounts(leads: Lead[]): Record<Stage, number> {
  const out = Object.fromEntries(STAGES.map((s) => [s, 0])) as Record<Stage, number>
  for (const l of leads) out[l.stage] += 1
  return out
}
