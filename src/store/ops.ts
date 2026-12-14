import { addYears, format } from 'date-fns'
import { STAGE_LABEL } from '@/lib/labels'
import { visibleAgentIds, can } from '@/lib/scope'
import type { Client, Db, Goal, Lead, LeadNote, Policy, Stage, User } from '@/lib/types'
import { uid } from '@/lib/utils'

/**
 * Every change goes through these functions, and each one checks the same access
 * rules as the screens. A real backend would run the same checks in the database.
 */
export class AccessError extends Error {}

function ownLead(db: Db, user: User, id: string): Lead {
  const lead = db.leads.find((l) => l.id === id)
  if (!lead || !visibleAgentIds(db, user).has(lead.agent_id)) throw new AccessError('You cannot change this lead.')
  return lead
}

const replaceLead = (db: Db, lead: Lead): Db => ({ ...db, leads: db.leads.map((l) => (l.id === lead.id ? lead : l)) })

const note = (user: User, text: string, kind: LeadNote['kind']): LeadNote => ({
  id: uid('n'),
  at: new Date().toISOString(),
  author_id: user.id,
  text,
  kind,
})

export function moveLead(db: Db, user: User, id: string, stage: Stage, lostReason?: string): Db {
  const lead = ownLead(db, user, id)
  if (lead.stage === stage) return db
  if (stage === 'lost' && !lostReason?.trim()) throw new Error('Say why the lead was lost.')
  return replaceLead(db, {
    ...lead,
    stage,
    lost_reason: stage === 'lost' ? lostReason!.trim() : null,
    updated_at: new Date().toISOString(),
    notes: [...lead.notes, note(user, `Moved from ${STAGE_LABEL[lead.stage]} to ${STAGE_LABEL[stage]}`, 'stage')],
  })
}

export function addNote(db: Db, user: User, id: string, text: string, kind: LeadNote['kind']): Db {
  const lead = ownLead(db, user, id)
  if (!text.trim()) return db
  return replaceLead(db, {
    ...lead,
    updated_at: new Date().toISOString(),
    notes: [...lead.notes, note(user, text.trim(), kind)],
  })
}

export function updateLead(db: Db, user: User, id: string, patch: Partial<Lead>): Db {
  const lead = ownLead(db, user, id)
  if (patch.agent_id && patch.agent_id !== lead.agent_id) {
    if (!can.reassignLeads(user.role)) throw new AccessError('Only a team lead or the owner can reassign leads.')
    if (!visibleAgentIds(db, user).has(patch.agent_id)) throw new AccessError('That agent is outside your team.')
  }
  const { id: _ignored, notes: _n, ...safe } = patch
  return replaceLead(db, { ...lead, ...safe, updated_at: new Date().toISOString() })
}

/** Closing a lead creates the client and the policy, so the dashboard updates at once. */
export function winLead(db: Db, user: User, id: string, carrierId: string, premium: number, now: Date) {
  const lead = ownLead(db, user, id)
  if (lead.stage === 'won' && lead.client_id) throw new Error('This lead is already closed.')
  const carrier = db.carriers.find((c) => c.id === carrierId)
  if (!carrier) throw new Error('Pick a carrier.')
  if (!carrier.lines.includes(lead.line)) throw new Error(`${carrier.name} does not write ${lead.line} policies.`)
  if (!(premium > 0)) throw new Error('Enter the annual premium.')

  const client: Client = {
    id: uid('cl'),
    name: lead.company ?? lead.name,
    kind: lead.company ? 'business' : 'personal',
    email: lead.email,
    phone: lead.phone,
    city: lead.city,
    agent_id: lead.agent_id,
    since: format(now, 'yyyy-MM-dd'),
  }
  const seq = 50000 + db.policies.length
  const policy: Policy = {
    id: uid('p'),
    number: `${carrier.short.slice(0, 2).toUpperCase()}-${seq}`,
    client_id: client.id,
    carrier_id: carrier.id,
    agent_id: lead.agent_id,
    line: lead.line,
    premium: Math.round(premium),
    written_at: now.toISOString(),
    starts_at: format(now, 'yyyy-MM-dd'),
    renews_at: format(addYears(now, lead.line === 'life' ? 10 : 1), 'yyyy-MM-dd'),
    status: 'pending',
  }
  const won: Lead = {
    ...lead,
    stage: 'won',
    client_id: client.id,
    next_step: null,
    next_step_at: null,
    updated_at: now.toISOString(),
    notes: [...lead.notes, note(user, `Won: ${carrier.name} policy ${policy.number}`, 'stage')],
  }
  return {
    db: { ...replaceLead(db, won), clients: [...db.clients, client], policies: [...db.policies, policy] },
    policy,
  }
}

export function setGoal(db: Db, user: User, goal: Goal): Db {
  if (!can.setGoals(user.role)) throw new AccessError('Only a team lead or the owner can set goals.')
  if (!visibleAgentIds(db, user).has(goal.agent_id)) throw new AccessError('That agent is outside your team.')
  if (goal.premium < 0 || goal.policies < 0) throw new Error('Goals cannot be negative.')
  const rest = db.goals.filter((g) => !(g.agent_id === goal.agent_id && g.month === goal.month))
  return { ...db, goals: [...rest, goal] }
}
