export type Role = 'owner' | 'manager' | 'agent'
export type Line = 'auto' | 'home' | 'life' | 'health' | 'commercial'
export type Stage = 'new' | 'contacted' | 'quoted' | 'negotiation' | 'won' | 'lost'
export type LeadSource = 'website' | 'referral' | 'partner' | 'walk-in' | 'campaign'
export type PolicyStatus = 'active' | 'pending' | 'lapsed' | 'cancelled'

export interface Team {
  id: string
  name: string
  manager_id: string
}

export interface User {
  id: string
  full_name: string
  email: string
  role: Role
  /** Agents and managers belong to a team; the owner has none. */
  team_id: string | null
  title: string
}

export interface Carrier {
  id: string
  name: string
  short: string
  color: string
  lines: Line[]
  /** Commission rate for new business, as a fraction. */
  commission: number
}

export interface LeadNote {
  id: string
  at: string
  author_id: string
  text: string
  kind: 'note' | 'call' | 'email' | 'stage'
}

export interface Lead {
  id: string
  name: string
  company: string | null
  email: string
  phone: string
  city: string
  source: LeadSource
  line: Line
  stage: Stage
  agent_id: string
  est_premium: number
  created_at: string
  updated_at: string
  next_step: string | null
  next_step_at: string | null
  lost_reason: string | null
  notes: LeadNote[]
  client_id: string | null
}

export interface Client {
  id: string
  name: string
  kind: 'personal' | 'business'
  email: string
  phone: string
  city: string
  agent_id: string
  since: string
}

export interface Policy {
  id: string
  number: string
  client_id: string
  carrier_id: string
  agent_id: string
  line: Line
  premium: number
  /** Date the policy was sold; drives "written premium". */
  written_at: string
  starts_at: string
  renews_at: string
  status: PolicyStatus
}

export interface Goal {
  agent_id: string
  /** First day of the month, yyyy-MM-01. */
  month: string
  premium: number
  policies: number
}

export interface StatementLine {
  policy_number: string
  insured: string
  premium: number
  commission: number
  /** Filled by matching; null when no policy matched. */
  policy_id: string | null
}

export interface Statement {
  id: string
  carrier_id: string
  period: string
  imported_at: string
  imported_by: string
  file_name: string
  lines: StatementLine[]
}

export interface Db {
  agency: { name: string; city: string }
  teams: Team[]
  users: User[]
  carriers: Carrier[]
  leads: Lead[]
  clients: Client[]
  policies: Policy[]
  goals: Goal[]
  statements: Statement[]
}
