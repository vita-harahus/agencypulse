import { describe, expect, it } from 'vitest'
import { seedDb } from '@/lib/seed'
import { scopeDb, visibleAgentIds } from '@/lib/scope'
import { conversion, pipeline, writtenPremium } from '@/lib/metrics'
import { AccessError, moveLead, setGoal, updateLead, winLead } from '@/store/ops'
import { ask } from '@/lib/ask'

const NOW = new Date('2026-12-14T10:00:00')
const db = seedDb(NOW)
const user = (id: string) => db.users.find((u) => u.id === id)!

describe('who sees what', () => {
  it('gives the owner every agent, a team lead one team, an agent only themselves', () => {
    expect(visibleAgentIds(db, user('u_owner')).size).toBe(8)
    const marco = [...visibleAgentIds(db, user('u_marco'))]
    expect(marco.every((id) => user(id).team_id === 't_personal')).toBe(true)
    expect([...visibleAgentIds(db, user('u_jordan'))]).toEqual(['u_jordan'])
  })

  it('filters leads, policies and statements by role', () => {
    const agent = scopeDb(db, user('u_sofia'))
    expect(agent.leads.length).toBeGreaterThan(0)
    expect(agent.leads.every((l) => l.agent_id === 'u_sofia')).toBe(true)
    expect(agent.policies.every((p) => p.agent_id === 'u_sofia')).toBe(true)
    const lead = scopeDb(db, user('u_priya'))
    expect(lead.leads.every((l) => user(l.agent_id).team_id === 't_commercial')).toBe(true)
    expect(lead.statements).toEqual([])
  })
})

describe('guarded changes', () => {
  const other = db.leads.find(
    (l) => l.agent_id === 'u_amara' && ['new', 'contacted', 'quoted', 'negotiation'].includes(l.stage),
  )!

  it('stops an agent from touching another agent lead', () => {
    expect(() => moveLead(db, user('u_jordan'), other.id, 'won')).toThrow(AccessError)
  })

  it('stops a team lead from reassigning outside their team', () => {
    expect(() => updateLead(db, user('u_marco'), other.id, { agent_id: 'u_jordan' })).toThrow(AccessError)
    expect(() => updateLead(db, user('u_priya'), other.id, { agent_id: 'u_jordan' })).toThrow(AccessError)
    const moved = updateLead(db, user('u_priya'), other.id, { agent_id: 'u_liam' })
    expect(moved.leads.find((l) => l.id === other.id)!.agent_id).toBe('u_liam')
  })

  it('needs a reason to mark a lead lost and logs the move', () => {
    expect(() => moveLead(db, user('u_amara'), other.id, 'lost')).toThrow()
    const next = moveLead(db, user('u_amara'), other.id, 'lost', 'Price too high')
    const l = next.leads.find((x) => x.id === other.id)!
    expect(l.lost_reason).toBe('Price too high')
    expect(l.notes.at(-1)!.kind).toBe('stage')
  })

  it('turns a won lead into a client and a pending policy', () => {
    const lead = db.leads.find((l) => l.line === 'commercial' && l.stage === 'quoted')!
    const { db: next, policy } = winLead(db, user('u_owner'), lead.id, 'c_keystone', 4200, NOW)
    expect(policy.status).toBe('pending')
    expect(next.clients).toHaveLength(db.clients.length + 1)
    expect(next.leads.find((l) => l.id === lead.id)!.stage).toBe('won')
    expect(() => winLead(db, user('u_owner'), lead.id, 'c_cedar', 4200, NOW)).toThrow(/does not write/)
  })

  it('lets only leads and the owner set goals, within their team', () => {
    const g = { agent_id: 'u_jordan', month: '2026-12-01', premium: 30000, policies: 20 }
    expect(() => setGoal(db, user('u_jordan'), g)).toThrow(AccessError)
    expect(() => setGoal(db, user('u_priya'), g)).toThrow(AccessError)
    expect(
      setGoal(db, user('u_marco'), g).goals.filter((x) => x.agent_id === 'u_jordan' && x.month === g.month),
    ).toEqual([g])
  })
})

describe('metrics', () => {
  it('leaves cancelled policies out of written premium', () => {
    const range = { start: new Date('2025-01-01'), end: NOW }
    const all = writtenPremium(db.policies, range)
    expect(all.policies.some((p) => p.status === 'cancelled')).toBe(false)
  })

  it('weights the pipeline below its full value', () => {
    const p = pipeline(db.leads)
    expect(p.weightedValue).toBeGreaterThan(0)
    expect(p.weightedValue).toBeLessThan(p.openValue)
  })

  it('computes a win rate between 0 and 1', () => {
    const c = conversion(db.leads, NOW)
    expect(c.decided).toBeGreaterThan(0)
    expect(c.rate).toBeGreaterThan(0)
    expect(c.rate).toBeLessThan(1)
  })
})

describe('ask the dashboard', () => {
  it('refuses to talk about people outside the user scope', () => {
    const marco = user('u_marco')
    const a = ask('How is Amara doing?', scopeDb(db, marco), marco, db.users, NOW)
    expect(a.text).toMatch(/outside what you can see/)
  })

  it('keeps commission figures for the owner', () => {
    const jordan = user('u_jordan')
    expect(ask('What commission did we earn?', scopeDb(db, jordan), jordan, db.users, NOW).text).toMatch(/owner only/)
    const owner = user('u_owner')
    expect(ask('What commission did we earn?', scopeDb(db, owner), owner, db.users, NOW).rows?.length).toBeGreaterThan(
      0,
    )
  })

  it('answers premium questions from scoped numbers', () => {
    const sofia = user('u_sofia')
    const a = ask('How much premium did we write this month?', scopeDb(db, sofia), sofia, db.users, NOW)
    expect(a.text).toMatch(/^You wrote \$/)
  })
})
