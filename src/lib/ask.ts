import { format, startOfYear, subMonths } from 'date-fns'
import { LINE_LABEL, LINES, SOURCE_LABEL, STAGE_LABEL } from './labels'
import {
  byCarrier,
  conversion,
  leaderboard,
  monthRange,
  overdueFollowUps,
  pipeline,
  renewalsDue,
  staleLeads,
  sum,
  writtenPremium,
} from './metrics'
import { can } from './scope'
import type { Db, LeadSource, Line, User } from './types'
import { formatMoney, formatPct } from './utils'

export interface Answer {
  text: string
  rows?: { label: string; value: string }[]
  link?: { to: string; label: string }
}

export const SUGGESTED = [
  'How much premium did we write this month?',
  'Who is closest to their goal?',
  'Which renewals are due in the next 30 days?',
  'Why are we losing deals?',
  'Which lead source converts best?',
  'What follow-ups are overdue?',
]

const has = (q: string, ...words: string[]) => words.some((w) => q.includes(w))

/**
 * Answers questions about the dashboard from the data this user is allowed to see.
 * The demo matches common phrasings with rules; in production an AI model turns the
 * question into the same scoped queries, so it can never read another team's numbers.
 */
export function ask(question: string, db: Db, user: User, everyone: User[], now: Date): Answer {
  const q = question.toLowerCase().trim()
  if (!q) return { text: 'Ask me about premium, goals, the pipeline, renewals or lost deals.' }

  // A name the user cannot see: say so instead of guessing.
  const outside = everyone.find(
    (u) => !db.users.some((v) => v.id === u.id) && q.includes(u.full_name.split(' ')[0].toLowerCase()),
  )
  if (outside)
    return {
      text: `${outside.full_name} is outside what you can see as ${user.role === 'agent' ? 'an agent' : 'a team lead'}, so I can't answer about them.`,
    }

  const lineAsked = LINES.find((l) => q.includes(l)) as Line | undefined
  const policies = lineAsked ? db.policies.filter((p) => p.line === lineAsked) : db.policies
  const scopeWord = user.role === 'agent' ? 'You' : user.role === 'manager' ? 'Your team' : 'The agency'

  if (has(q, 'commission', 'carrier owe', 'underpaid')) {
    if (!can.seeCommission(user.role)) return { text: 'Commission figures are visible to the agency owner only.' }
    const rows = byCarrier(db, policies, monthRange(now)).map((c) => ({
      label: c.name,
      value: `${formatMoney(c.commission)} on ${formatMoney(c.premium)}`,
    }))
    return {
      text: `Expected commission this month is ${formatMoney(sum(byCarrier(db, policies, monthRange(now)).map((c) => c.commission)))}.`,
      rows,
      link: { to: '/commissions', label: 'Check a carrier statement' },
    }
  }

  if (has(q, 'renew')) {
    const days = Number(q.match(/(\d+)\s*day/)?.[1] ?? 30)
    const due = renewalsDue(policies, now, days)
    return {
      text: `${due.length} ${due.length === 1 ? 'policy renews' : 'policies renew'} in the next ${days} days, worth ${formatMoney(sum(due.map((p) => p.premium)))}.`,
      rows: due.slice(0, 6).map((p) => ({
        label: `${db.clients.find((c) => c.id === p.client_id)?.name ?? p.number} · ${LINE_LABEL[p.line]}`,
        value: `${format(new Date(`${p.renews_at}T12:00:00`), 'MMM d')} · ${formatMoney(p.premium)}`,
      })),
      link: { to: '/renewals', label: 'Open renewals' },
    }
  }

  if (has(q, 'lost', 'losing', 'lose')) {
    const lost = db.leads.filter((l) => l.stage === 'lost' && (!lineAsked || l.line === lineAsked))
    const reasons = new Map<string, number>()
    for (const l of lost)
      reasons.set(l.lost_reason ?? 'No reason', (reasons.get(l.lost_reason ?? 'No reason') ?? 0) + 1)
    const sorted = [...reasons.entries()].sort((a, b) => b[1] - a[1])
    if (!sorted.length) return { text: 'No lost deals on record.' }
    return {
      text: `"${sorted[0][0]}" is the top reason: ${sorted[0][1]} of ${lost.length} lost deals (${formatPct(sorted[0][1] / lost.length)}).`,
      rows: sorted.map(([label, n]) => ({ label, value: `${n} · ${formatPct(n / lost.length)}` })),
    }
  }

  if (has(q, 'source', 'channel', 'where do')) {
    const by = new Map<LeadSource, { won: number; decided: number }>()
    for (const l of db.leads) {
      if (l.stage !== 'won' && l.stage !== 'lost') continue
      const s = by.get(l.source) ?? { won: 0, decided: 0 }
      s.decided += 1
      if (l.stage === 'won') s.won += 1
      by.set(l.source, s)
    }
    const rows = [...by.entries()]
      .map(([s, v]) => ({ s, rate: v.decided ? v.won / v.decided : 0, ...v }))
      .sort((a, b) => b.rate - a.rate)
    if (!rows.length) return { text: 'There are no decided leads yet.' }
    return {
      text: `${SOURCE_LABEL[rows[0].s]} converts best: ${formatPct(rows[0].rate)} of decided leads are won.`,
      rows: rows.map((r) => ({ label: SOURCE_LABEL[r.s], value: `${formatPct(r.rate)} · ${r.won} of ${r.decided}` })),
    }
  }

  if (has(q, 'overdue', 'follow', 'stale', 'untouched')) {
    const overdue = overdueFollowUps(db.leads, now)
    const stale = staleLeads(db.leads, now)
    return {
      text: `${overdue.length} follow-ups are overdue and ${stale.length} open leads haven't been touched in a week.`,
      rows: overdue.slice(0, 6).map((l) => ({
        label: l.company ?? l.name,
        value: `${l.next_step ?? ''} · due ${format(new Date(`${l.next_step_at}T12:00:00`), 'MMM d')}`,
      })),
      link: { to: '/pipeline?view=overdue', label: 'Open overdue leads' },
    }
  }

  if (has(q, 'goal', 'on track', 'pace', 'closest', 'best agent', 'top agent', 'leader', 'who')) {
    const board = leaderboard(db, now)
    if (user.role === 'agent') {
      const mine = board[0]
      if (!mine?.goal) return { text: 'There is no goal set for you this month yet.' }
      return {
        text: `You've written ${formatMoney(mine.premium)} of your ${formatMoney(mine.goal)} goal (${formatPct(mine.progress ?? 0)}). ${(mine.pace ?? 0) >= 1 ? "That's ahead of pace." : `To catch up you need ${formatMoney(mine.goal - mine.premium)} more this month.`}`,
      }
    }
    const ranked = [...board].sort((a, b) => (b.progress ?? 0) - (a.progress ?? 0))
    return {
      text: ranked[0]
        ? `${ranked[0].user.full_name} is closest to goal at ${formatPct(ranked[0].progress ?? 0)}.`
        : 'No agents in your view.',
      rows: ranked.map((r) => ({
        label: r.user.full_name,
        value: r.goal ? `${formatPct(r.progress ?? 0)} of ${formatMoney(r.goal)}` : 'No goal',
      })),
      link: { to: '/team', label: 'Open team goals' },
    }
  }

  if (has(q, 'win rate', 'conversion', 'convert', 'close rate')) {
    const c = conversion(lineAsked ? db.leads.filter((l) => l.line === lineAsked) : db.leads, now)
    return { text: `Win rate over the last 90 days is ${formatPct(c.rate)}: ${c.won} won of ${c.decided} decided.` }
  }

  if (has(q, 'pipeline', 'open leads', 'deals')) {
    const p = pipeline(lineAsked ? db.leads.filter((l) => l.line === lineAsked) : db.leads)
    return {
      text: `${p.openCount} open leads worth ${formatMoney(p.openValue)} a year, about ${formatMoney(p.weightedValue)} once weighted by stage.`,
      rows: p.stages.map((s) => ({ label: STAGE_LABEL[s.stage], value: `${s.count} · ${formatMoney(s.value)}` })),
      link: { to: '/pipeline', label: 'Open the pipeline' },
    }
  }

  if (has(q, 'carrier')) {
    const rows = byCarrier(db, policies, monthRange(now))
    return {
      text: rows[0]
        ? `${rows[0].name} leads this month with ${formatMoney(rows[0].premium)}.`
        : 'No policies this month yet.',
      rows: rows.map((c) => ({ label: c.name, value: `${formatMoney(c.premium)} · ${c.count} policies` })),
    }
  }

  if (has(q, 'premium', 'write', 'wrote', 'sold', 'sales', 'revenue', 'how much', 'how are we')) {
    const lastMonth = has(q, 'last month')
    const ytd = has(q, 'year', 'ytd')
    const range = ytd
      ? { start: startOfYear(now), end: now }
      : lastMonth
        ? monthRange(subMonths(now, 1))
        : monthRange(now)
    const w = writtenPremium(policies, range)
    const when = ytd ? 'so far this year' : lastMonth ? 'last month' : 'this month'
    return {
      text: `${scopeWord} wrote ${formatMoney(w.premium)}${lineAsked ? ` of ${LINE_LABEL[lineAsked].toLowerCase()} premium` : ''} ${when}, across ${w.count} policies.`,
      rows: lineAsked
        ? undefined
        : LINES.map((l) => ({
            label: LINE_LABEL[l],
            value: formatMoney(sum(w.policies.filter((p) => p.line === l).map((p) => p.premium))),
          })).filter((r) => r.value !== '$0'),
    }
  }

  return {
    text: "I couldn't match that to the data yet. Try one of the questions below, or ask about premium, goals, renewals, the pipeline or lost deals.",
  }
}
