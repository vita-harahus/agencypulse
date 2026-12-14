import type { Db, Role, User } from './types'

/**
 * Who sees what. This is the single place the access rules live:
 * an agent sees their own book, a team lead sees their team, the owner sees the agency.
 */
export function visibleAgentIds(db: Db, user: User): Set<string> {
  if (user.role === 'owner') return new Set(db.users.filter((u) => u.role !== 'owner').map((u) => u.id))
  if (user.role === 'manager')
    return new Set(db.users.filter((u) => u.team_id === user.team_id && u.role !== 'owner').map((u) => u.id))
  return new Set([user.id])
}

export function scopeDb(db: Db, user: User): Db {
  const ids = visibleAgentIds(db, user)
  const clients = db.clients.filter((c) => ids.has(c.agent_id))
  const policies = db.policies.filter((p) => ids.has(p.agent_id))
  return {
    ...db,
    users: db.users.filter((u) => ids.has(u.id) || u.id === user.id),
    teams: user.role === 'owner' ? db.teams : db.teams.filter((t) => t.id === user.team_id),
    leads: db.leads.filter((l) => ids.has(l.agent_id)),
    clients,
    policies,
    goals: db.goals.filter((g) => ids.has(g.agent_id)),
    statements: user.role === 'owner' ? db.statements : [],
  }
}

export const can = {
  seeTeam: (r: Role) => r !== 'agent',
  setGoals: (r: Role) => r !== 'agent',
  importStatements: (r: Role) => r === 'owner',
  reassignLeads: (r: Role) => r !== 'agent',
  seeCommission: (r: Role) => r === 'owner',
}
