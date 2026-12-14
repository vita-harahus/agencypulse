import { differenceInCalendarDays, parseISO } from 'date-fns'
import { LINE_LABEL, OPEN_STAGES, SOURCE_LABEL, STAGE_LABEL, STAGE_WEIGHT } from './labels'
import type { Db, Lead } from './types'
import { daysText, formatMoney } from './utils'

export interface LeadBrief {
  headline: string
  facts: string[]
  risk: string | null
  suggestion: string
}

/**
 * A short brief on a lead, built from its own notes and dates. In the demo this runs
 * on simple rules in the browser; in production the same shape comes from an AI model
 * that reads the full history.
 */
export function leadBrief(db: Db, lead: Lead, now: Date): LeadBrief {
  const who = lead.company ?? lead.name
  const idle = differenceInCalendarDays(now, parseISO(lead.updated_at))
  const calls = lead.notes.filter((n) => n.kind === 'call').length
  const emails = lead.notes.filter((n) => n.kind === 'email').length
  const age = differenceInCalendarDays(now, parseISO(lead.created_at))
  const sameLineWon = db.leads.filter((l) => l.line === lead.line && l.stage === 'won').length
  const sameLineLost = db.leads.filter((l) => l.line === lead.line && l.stage === 'lost').length
  const lineRate = sameLineWon + sameLineLost ? sameLineWon / (sameLineWon + sameLineLost) : null

  const facts = [
    `${LINE_LABEL[lead.line]} lead from ${SOURCE_LABEL[lead.source].toLowerCase()}, opened ${daysText(age)} ago.`,
    `${calls} call${calls === 1 ? '' : 's'} and ${emails} email${emails === 1 ? '' : 's'} logged so far.`,
  ]
  if (lineRate !== null)
    facts.push(
      `The agency wins ${Math.round(lineRate * 100)}% of decided ${LINE_LABEL[lead.line].toLowerCase()} leads.`,
    )

  if (lead.stage === 'won')
    return {
      headline: `${who} is a client now, worth about ${formatMoney(lead.est_premium)} a year.`,
      facts,
      risk: null,
      suggestion: 'Ask for a referral and check whether a second line fits, such as home with auto.',
    }
  if (lead.stage === 'lost')
    return {
      headline: `${who} was lost: ${lead.lost_reason ?? 'no reason recorded'}.`,
      facts,
      risk: null,
      suggestion: 'Set a reminder for 30 days before their current policy renews, when switching costs least.',
    }

  const late = lead.next_step_at !== null && differenceInCalendarDays(now, parseISO(lead.next_step_at)) > 0
  const risk = late
    ? `The follow-up was due ${daysText(differenceInCalendarDays(now, parseISO(lead.next_step_at!)))} ago.`
    : idle >= 7
      ? `Nobody has touched this lead for ${daysText(idle)}.`
      : !lead.next_step
        ? 'There is no next step planned.'
        : null

  const nextByStage: Record<string, string> = {
    new: 'Call within a day; leads answered the same day close far more often.',
    contacted: 'Gather the current policy and renewal date, then send a quote.',
    quoted: 'Walk them through the quote by phone instead of waiting for a reply.',
    negotiation: 'Offer a bundle or a higher deductible to close the price gap.',
  }

  return {
    headline: `${who} is at ${STAGE_LABEL[lead.stage]}, about ${formatMoney(lead.est_premium)} a year (${formatMoney(
      lead.est_premium * STAGE_WEIGHT[lead.stage],
    )} weighted).`,
    facts,
    risk,
    suggestion: OPEN_STAGES.includes(lead.stage) ? nextByStage[lead.stage] : '',
  }
}
