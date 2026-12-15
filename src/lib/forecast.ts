import { addMonths, differenceInCalendarDays, format, parseISO, startOfMonth, subMonths } from 'date-fns'
import { LINES, OPEN_STAGES, STAGE_WEIGHT } from './labels'
import { monthRange, sum, writtenPremium } from './metrics'
import type { Db, Lead, Line, Policy } from './types'

export interface Scenario {
  /** Share of renewing premium the agency keeps, 0 to 1. */
  retention: number
  /** Extra close rate on the open pipeline, in points (0.1 = +10 points). */
  winLift: number
  /** New business compared to the last six months, 1 = same pace. */
  newBizPace: number
}

export interface ForecastMonth {
  key: string
  label: string
  retained: number
  churned: number
  pipeline: number
  newBiz: number
  total: number
}

/** Months until an open lead is likely to close, by how far along it is. */
const CLOSE_IN: Record<string, number> = { negotiation: 0, quoted: 1, contacted: 2, new: 3 }

/** Premium kept on renewal over the last year, from policies old enough to have had the chance to leave. */
export function historicRetention(policies: Policy[], now: Date) {
  const seasoned = policies.filter((p) => differenceInCalendarDays(now, parseISO(p.starts_at)) > 120)
  const total = sum(seasoned.map((p) => p.premium))
  if (total === 0) return 0.9
  const lost = sum(seasoned.filter((p) => p.status === 'lapsed' || p.status === 'cancelled').map((p) => p.premium))
  return Math.min(0.99, Math.max(0.5, 1 - lost / total))
}

/** Average new premium written per month over the last six full months. */
export function newBizRunRate(policies: Policy[], now: Date) {
  const months = Array.from({ length: 6 }, (_, i) => writtenPremium(policies, monthRange(subMonths(now, i + 1))))
  return sum(months.map((m) => m.premium)) / 6
}

function closeMonth(lead: Lead, now: Date) {
  if (lead.next_step_at) {
    const diff =
      (parseISO(lead.next_step_at).getFullYear() - now.getFullYear()) * 12 +
      parseISO(lead.next_step_at).getMonth() -
      now.getMonth()
    if (diff >= 0) return Math.min(diff + (CLOSE_IN[lead.stage] ?? 1), 5)
  }
  return CLOSE_IN[lead.stage] ?? 1
}

/**
 * Twelve months of premium the agency can expect: renewals it keeps,
 * open leads that close, and new business at the current pace.
 */
export function forecast(db: Db, now: Date, s: Scenario, months = 12): ForecastMonth[] {
  const first = startOfMonth(now)
  const runRate = newBizRunRate(db.policies, now) * s.newBizPace
  const pipe = new Array<number>(months).fill(0)
  for (const l of db.leads.filter((x) => OPEN_STAGES.includes(x.stage))) {
    const chance = Math.min(1, STAGE_WEIGHT[l.stage] + s.winLift)
    const m = closeMonth(l, now)
    if (m < months) pipe[m] += l.est_premium * chance
  }
  return Array.from({ length: months }, (_, i) => {
    const d = addMonths(first, i)
    const key = format(d, 'yyyy-MM')
    const renewing = sum(
      db.policies.filter((p) => p.status === 'active' && p.renews_at.startsWith(key)).map((p) => p.premium),
    )
    // Pipeline covers the first months; fresh leads take about a quarter to turn into premium.
    const ramp = Math.min(1, i / 3)
    const retained = Math.round(renewing * s.retention)
    const newBiz = Math.round(runRate * ramp)
    const pipeline = Math.round(pipe[i])
    return {
      key,
      label: format(d, 'MMM'),
      retained,
      churned: renewing - retained,
      pipeline,
      newBiz,
      total: retained + pipeline + newBiz,
    }
  })
}

/** Premium renewing per line and month: shows where the busy months are. */
export function renewalHeat(policies: Policy[], now: Date, months = 12) {
  const first = startOfMonth(now)
  const keys = Array.from({ length: months }, (_, i) => format(addMonths(first, i), 'yyyy-MM'))
  const all = LINES.map((line: Line) => ({
    line,
    cells: keys.map((k) =>
      sum(
        policies
          .filter((p) => p.status === 'active' && p.line === line && p.renews_at.startsWith(k))
          .map((p) => p.premium),
      ),
    ),
  }))
  // Life policies renew in years, not months; a row of empty cells only adds noise.
  const rows = all.filter((r) => r.cells.some((v) => v > 0))
  const max = Math.max(1, ...rows.flatMap((r) => r.cells))
  return { keys, labels: keys.map((k) => format(parseISO(`${k}-01`), 'MMM')), rows, max }
}
