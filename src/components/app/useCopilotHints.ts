import { useMemo } from 'react'
import { AlarmClock, CalendarClock, Hourglass, Target, type LucideIcon } from 'lucide-react'
import { addDays, format } from 'date-fns'
import { useAppData, useMe } from '@/store/AppData'
import { goalFor, monthRange, overdueFollowUps, renewalsDue, staleLeads, sum, writtenPremium } from '@/lib/metrics'
import { formatMoney, formatPct } from '@/lib/utils'

export interface Hint {
  id: string
  icon: LucideIcon
  title: string
  text: string
  to: string
  cta: string
}

/** Reads the same scoped numbers as the dashboard and turns them into the next few things worth doing. */
export function useCopilotHints(): Hint[] {
  const me = useMe()
  const { scoped: db, now } = useAppData()
  return useMemo(() => {
    const out: Hint[] = []
    const overdue = overdueFollowUps(db.leads, now)
    if (overdue.length) {
      const top = [...overdue].sort((a, b) => b.est_premium - a.est_premium)[0]
      out.push({
        id: 'overdue',
        icon: AlarmClock,
        title: `${overdue.length} follow-up${overdue.length === 1 ? '' : 's'} overdue`,
        text: `Start with ${top.name}: about ${formatMoney(top.est_premium)} a year is waiting on a call.`,
        to: `/leads/${top.id}`,
        cta: 'Open lead',
      })
    }
    const soon = format(addDays(now, 30), 'yyyy-MM-dd')
    const renewals = renewalsDue(db.policies, now, 30).filter((p) => p.renews_at <= soon)
    if (renewals.length) {
      out.push({
        id: 'renewals',
        icon: CalendarClock,
        title: `${renewals.length} renewal${renewals.length === 1 ? '' : 's'} in 30 days`,
        text: `${formatMoney(sum(renewals.map((p) => p.premium)))} in premium. A call two weeks ahead keeps most of it.`,
        to: '/renewals',
        cta: 'See renewals',
      })
    }
    const stale = staleLeads(db.leads, now)
    if (stale.length) {
      out.push({
        id: 'stale',
        icon: Hourglass,
        title: `${stale.length} lead${stale.length === 1 ? '' : 's'} going cold`,
        text: 'Nobody has touched them for a week. A short check-in message often brings them back.',
        to: '/pipeline?view=stale',
        cta: 'Review leads',
      })
    }
    if (me.role === 'agent') {
      const g = goalFor(db, me.id, now)
      if (g) {
        const done = writtenPremium(
          db.policies.filter((p) => p.agent_id === me.id),
          monthRange(now),
        ).premium
        out.push({
          id: 'goal',
          icon: Target,
          title: `${formatPct(g.premium ? done / g.premium : 0)} of your monthly goal`,
          text: `${formatMoney(Math.max(0, g.premium - done))} still to write this month.`,
          to: '/',
          cta: 'Open dashboard',
        })
      }
    }
    return out
  }, [db, now, me])
}
