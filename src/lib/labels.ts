import type { Line, LeadSource, PolicyStatus, Role, Stage } from './types'

export const ROLE_LABEL: Record<Role, string> = { owner: 'Owner', manager: 'Team lead', agent: 'Agent' }

export const STAGES: Stage[] = ['new', 'contacted', 'quoted', 'negotiation', 'won', 'lost']
export const OPEN_STAGES: Stage[] = ['new', 'contacted', 'quoted', 'negotiation']
export const STAGE_LABEL: Record<Stage, string> = {
  new: 'New',
  contacted: 'Contacted',
  quoted: 'Quoted',
  negotiation: 'Negotiation',
  won: 'Won',
  lost: 'Lost',
}
/** Chance a lead in this stage closes; used for the weighted pipeline. */
export const STAGE_WEIGHT: Record<Stage, number> = {
  new: 0.1,
  contacted: 0.25,
  quoted: 0.5,
  negotiation: 0.75,
  won: 1,
  lost: 0,
}
export const STAGE_STYLE: Record<Stage, string> = {
  new: 'bg-st-new-bg text-st-new',
  contacted: 'bg-st-contacted-bg text-st-contacted',
  quoted: 'bg-st-quoted-bg text-st-quoted',
  negotiation: 'bg-st-nego-bg text-st-nego',
  won: 'bg-st-won-bg text-st-won',
  lost: 'bg-st-lost-bg text-st-lost',
}
export const STAGE_DOT: Record<Stage, string> = {
  new: 'bg-st-new',
  contacted: 'bg-st-contacted',
  quoted: 'bg-st-quoted',
  negotiation: 'bg-st-nego',
  won: 'bg-st-won',
  lost: 'bg-st-lost',
}

export const LINES: Line[] = ['auto', 'home', 'life', 'health', 'commercial']
export const LINE_LABEL: Record<Line, string> = {
  auto: 'Auto',
  home: 'Home',
  life: 'Life',
  health: 'Health',
  commercial: 'Commercial',
}

export const SOURCE_LABEL: Record<LeadSource, string> = {
  website: 'Website',
  referral: 'Referral',
  partner: 'Partner',
  'walk-in': 'Walk-in',
  campaign: 'Campaign',
}

export const POLICY_STATUS_LABEL: Record<PolicyStatus, string> = {
  active: 'Active',
  pending: 'Pending',
  lapsed: 'Lapsed',
  cancelled: 'Cancelled',
}
export const POLICY_STATUS_STYLE: Record<PolicyStatus, string> = {
  active: 'bg-st-won-bg text-st-won',
  pending: 'bg-st-nego-bg text-st-nego',
  lapsed: 'bg-st-lost-bg text-st-lost',
  cancelled: 'bg-st-new-bg text-st-new',
}

export const LINE_COLOR: Record<Line, string> = {
  auto: 'var(--chart-1)',
  home: 'var(--chart-2)',
  life: 'var(--chart-3)',
  health: 'var(--chart-4)',
  commercial: 'var(--chart-5)',
}
