import { addDays, addYears, format, startOfMonth, subDays, subMonths } from 'date-fns'
import { OPEN_STAGES } from './labels'
import type { Carrier, Client, Db, Goal, Lead, LeadNote, LeadSource, Line, Policy, Stage, User } from './types'

/** Small seeded random generator, so the demo agency is the same on every visit. */
function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const iso = (d: Date) => d.toISOString()
const day = (d: Date) => format(d, 'yyyy-MM-dd')

export const DEMO_PASSWORD = 'demo1234'

const USERS: User[] = [
  {
    id: 'u_owner',
    full_name: 'Rachel Kim',
    email: 'rachel@harborline.demo',
    role: 'owner',
    team_id: null,
    title: 'Agency principal',
  },
  {
    id: 'u_marco',
    full_name: 'Marco Silva',
    email: 'marco@harborline.demo',
    role: 'manager',
    team_id: 't_personal',
    title: 'Personal lines lead',
  },
  {
    id: 'u_priya',
    full_name: 'Priya Nair',
    email: 'priya@harborline.demo',
    role: 'manager',
    team_id: 't_commercial',
    title: 'Commercial lines lead',
  },
  {
    id: 'u_jordan',
    full_name: 'Jordan Blake',
    email: 'jordan@harborline.demo',
    role: 'agent',
    team_id: 't_personal',
    title: 'Agent',
  },
  {
    id: 'u_sofia',
    full_name: 'Sofia Alvarez',
    email: 'sofia@harborline.demo',
    role: 'agent',
    team_id: 't_personal',
    title: 'Agent',
  },
  {
    id: 'u_ethan',
    full_name: 'Ethan Park',
    email: 'ethan@harborline.demo',
    role: 'agent',
    team_id: 't_personal',
    title: 'Junior agent',
  },
  {
    id: 'u_amara',
    full_name: 'Amara Okafor',
    email: 'amara@harborline.demo',
    role: 'agent',
    team_id: 't_commercial',
    title: 'Senior agent',
  },
  {
    id: 'u_liam',
    full_name: 'Liam Novak',
    email: 'liam@harborline.demo',
    role: 'agent',
    team_id: 't_commercial',
    title: 'Agent',
  },
  {
    id: 'u_grace',
    full_name: 'Grace Chen',
    email: 'grace@harborline.demo',
    role: 'agent',
    team_id: 't_commercial',
    title: 'Agent',
  },
]

const CARRIERS: Carrier[] = [
  {
    id: 'c_northstar',
    name: 'Northstar Mutual',
    short: 'Northstar',
    color: 'var(--chart-1)',
    lines: ['auto', 'home'],
    commission: 0.12,
  },
  {
    id: 'c_bluepeak',
    name: 'Bluepeak Insurance',
    short: 'Bluepeak',
    color: 'var(--chart-2)',
    lines: ['auto', 'home', 'commercial'],
    commission: 0.11,
  },
  { id: 'c_cedar', name: 'Cedar Life', short: 'Cedar', color: 'var(--chart-5)', lines: ['life'], commission: 0.45 },
  {
    id: 'c_keystone',
    name: 'Keystone Commercial',
    short: 'Keystone',
    color: 'var(--chart-3)',
    lines: ['commercial'],
    commission: 0.13,
  },
  {
    id: 'c_atlas',
    name: 'Atlas Health',
    short: 'Atlas',
    color: 'var(--chart-4)',
    lines: ['health', 'life'],
    commission: 0.08,
  },
]

const FIRST = [
  'Olivia',
  'Noah',
  'Emma',
  'Lucas',
  'Mia',
  'Henry',
  'Ava',
  'Leo',
  'Isla',
  'Mateo',
  'Zoe',
  'Caleb',
  'Nora',
  'Owen',
  'Ruby',
  'Elias',
  'Hazel',
  'Isaac',
  'Layla',
  'Miles',
  'Chloe',
  'Adam',
  'Stella',
  'Felix',
  'Aria',
  'Hugo',
  'Lena',
  'Ryan',
  'Maya',
  'Theo',
]
const LAST = [
  'Bennett',
  'Foster',
  'Hayes',
  'Murphy',
  'Reid',
  'Sullivan',
  'Wright',
  'Coleman',
  'Ortiz',
  'Patel',
  'Russo',
  'Gallagher',
  'Brooks',
  'Moreno',
  'Ward',
  'Fischer',
  'Ahmed',
  'Lindqvist',
  'Duarte',
  'Kowalski',
]
// Business names are built from two short lists, so no company repeats across the demo.
const BIZ_PREFIX = [
  'Harbor',
  'Maple & Main',
  'Summit',
  'Riverbend',
  'Copperline',
  'Lakeside',
  'Pine Ridge',
  'Brightside',
  'Ironwood',
  'Northgate',
  'Bluewater',
  'Oak & Ember',
  'Silverline',
  'Granite Peak',
  'Fernwood',
  'Cobalt',
  'Casco Bay',
  'Lighthouse',
  'Old Port',
  'Fore River',
  'Back Cove',
  'Seaside',
  'Kettle Cove',
  'Birchwood',
  'Stonewall',
  'Driftwood',
  'Tidewater',
  'Evergreen',
  'Highland',
  'Westwind',
  'Sandpiper',
  'Red Barn',
  'Black Bear',
  'Cedar Point',
  'Moose Hill',
  'Saltwater',
  'Larkspur',
  'Two Lights',
  'Bayview',
  'Wildflower',
  'Ledgewood',
]
const BIZ_KIND = [
  'Logistics',
  'Bakery',
  'Dental Group',
  'Auto Repair',
  'Electric',
  'Yoga Studio',
  'Builders',
  'Daycare',
  'Brewing Co.',
  'Pharmacy',
  'Marine',
  'Restaurant',
  'Courier',
  'Roofing',
  'Vet Clinic',
  'IT Services',
  'Landscaping',
  'Plumbing',
  'Coffee Roasters',
  'Fitness',
  'Florist',
  'Print Shop',
  'Cleaning Co.',
  'Physical Therapy',
  'Bookkeeping',
]
const CITIES = [
  'Portland, ME',
  'South Portland, ME',
  'Westbrook, ME',
  'Falmouth, ME',
  'Scarborough, ME',
  'Brunswick, ME',
  'Saco, ME',
]

const PREMIUM: Record<Line, [number, number]> = {
  auto: [900, 2600],
  home: [1100, 3400],
  life: [600, 4200],
  health: [2400, 7800],
  commercial: [3500, 28000],
}

const NEXT_STEPS: Record<Stage, string[]> = {
  new: ['First call to qualify', 'Send intro email with checklist'],
  contacted: ['Collect driver and vehicle details', 'Get current declarations page', 'Book a review call'],
  quoted: ['Walk through the two quotes', 'Follow up on quote sent Monday'],
  negotiation: [
    'Confirm deductible choice',
    'Send application for e-signature',
    'Answer question about bundling discount',
  ],
  won: [],
  lost: [],
}

const LOST_REASONS = [
  'Price: renewed with current carrier',
  'Went with a direct online carrier',
  'No longer needs coverage',
  'Stopped responding',
]

export function seedDb(now: Date = new Date()): Db {
  const r = rng(20261214)
  const pick = <T>(arr: readonly T[]) => arr[Math.floor(r() * arr.length)]!
  const between = (a: number, b: number) => Math.round((a + r() * (b - a)) / 10) * 10

  const agents = USERS.filter((u) => u.role === 'agent')
  // Some agents sell more: a stable "strength" per agent shapes their book.
  const strength: Record<string, number> = {
    u_jordan: 1.25,
    u_sofia: 1,
    u_ethan: 0.6,
    u_amara: 1.35,
    u_liam: 0.9,
    u_grace: 0.8,
  }
  const linesFor = (a: User): Line[] =>
    a.team_id === 't_commercial'
      ? ['commercial', 'commercial', 'commercial', 'life', 'health']
      : ['auto', 'auto', 'home', 'home', 'life', 'health']
  const carrierFor = (line: Line) => pick(CARRIERS.filter((c) => c.lines.includes(line)))

  const clients: Client[] = []
  const policies: Policy[] = []
  let policySeq = 41200
  let nameSeq = 0
  const usedPeople = new Set<string>()
  const personName = () => {
    for (;;) {
      nameSeq += 1
      const name = `${FIRST[(nameSeq * 7) % FIRST.length]} ${LAST[(nameSeq * 11 + Math.floor(nameSeq / LAST.length)) % LAST.length]}`
      if (!usedPeople.has(name)) {
        usedPeople.add(name)
        return name
      }
    }
  }
  let bizSeq = 0
  const usedBiz = new Set<string>()
  const businessName = () => {
    for (;;) {
      bizSeq += 1
      const name = `${BIZ_PREFIX[(bizSeq * 7) % BIZ_PREFIX.length]} ${BIZ_KIND[(bizSeq * 3) % BIZ_KIND.length]}`
      if (!usedBiz.has(name)) {
        usedBiz.add(name)
        return name
      }
    }
  }
  const contact = (name: string) => {
    const slug = name
      .toLowerCase()
      .replace(/[^a-z]+/g, '.')
      .replace(/^\.|\.$/g, '')
    return { email: `${slug}@example.com`, phone: `(207) 555-${String(1000 + Math.floor(r() * 8999)).slice(0, 4)}` }
  }

  const addPolicy = (client: Client, agent: User, line: Line, writtenAt: Date): Policy => {
    const carrier = carrierFor(line)
    const [lo, hi] = PREMIUM[line]
    const start = addDays(writtenAt, Math.floor(r() * 10))
    const age = (now.getTime() - writtenAt.getTime()) / 86400000
    let status: Policy['status'] = 'active'
    if (start > now) status = 'pending'
    else if (age > 200 && r() < 0.06) status = 'lapsed'
    else if (age > 120 && r() < 0.04) status = 'cancelled'
    policySeq += 1 + Math.floor(r() * 3)
    const p: Policy = {
      id: `p_${policySeq}`,
      number: `${carrier.short.slice(0, 2).toUpperCase()}-${policySeq}`,
      client_id: client.id,
      carrier_id: carrier.id,
      agent_id: agent.id,
      line,
      premium: between(lo, hi),
      written_at: iso(writtenAt),
      starts_at: day(start),
      renews_at: day(addYears(start, line === 'life' ? 10 : 1)),
      status,
    }
    policies.push(p)
    return p
  }

  // Thirteen months of sold business, so every chart has a full year to compare against.
  for (const agent of agents) {
    const s = strength[agent.id] ?? 1
    for (let m = 12; m >= 0; m--) {
      const monthStart = startOfMonth(subMonths(now, m))
      // Seasonality: a little busier in spring and before year end.
      const month = monthStart.getMonth()
      const season = [0.8, 0.85, 1.1, 1.2, 1.15, 1, 0.9, 0.85, 1, 1.05, 1.15, 1.2][month]!
      const daysInScope = m === 0 ? now.getDate() : 28
      const count = Math.max(0, Math.round((3 + r() * 3) * s * season * (daysInScope / 28)))
      for (let i = 0; i < count; i++) {
        const writtenAt = addDays(monthStart, Math.floor(r() * daysInScope))
        if (writtenAt > now) continue
        const line = pick(linesFor(agent))
        const business = line === 'commercial'
        const name = business ? businessName() : personName()
        const existing = clients.find((c) => c.name === name && c.agent_id === agent.id)
        const client: Client = existing ?? {
          id: `cl_${clients.length + 1}`,
          name,
          kind: business ? 'business' : 'personal',
          ...contact(name),
          city: pick(CITIES),
          agent_id: agent.id,
          since: day(writtenAt),
        }
        if (!existing) clients.push(client)
        addPolicy(client, agent, line, writtenAt)
        // Cross-sell: some personal clients bundle home with auto.
        if (!business && line === 'auto' && r() < 0.3) addPolicy(client, agent, 'home', addDays(writtenAt, 1))
      }
    }
  }

  // Leads: an open pipeline plus recent wins and losses.
  const leads: Lead[] = []
  const sources: LeadSource[] = ['website', 'website', 'referral', 'referral', 'partner', 'walk-in', 'campaign']
  for (const agent of agents) {
    const s = strength[agent.id] ?? 1
    const total = Math.round(9 + 7 * s)
    for (let i = 0; i < total; i++) {
      const line = pick(linesFor(agent))
      const business = line === 'commercial'
      const person = personName()
      const company = business ? businessName() : null
      const createdAt = subDays(now, Math.floor(r() * 75))
      const roll = r()
      const stage: Stage = roll < 0.17 ? 'won' : roll < 0.3 ? 'lost' : OPEN_STAGES[Math.min(3, Math.floor(r() * 4.2))]!
      const updatedAt = new Date(Math.min(now.getTime(), createdAt.getTime() + r() * 20 * 86400000))
      const [lo, hi] = PREMIUM[line]
      const notes: LeadNote[] = [
        {
          id: `n_${leads.length}_0`,
          at: iso(createdAt),
          author_id: agent.id,
          kind: 'note',
          text: `Came in through ${sources[i % sources.length]}. Interested in ${line} cover${business ? ` for ${company}` : ''}.`,
        },
      ]
      if (stage !== 'new')
        notes.push({
          id: `n_${leads.length}_1`,
          at: iso(addDays(createdAt, 1)),
          author_id: agent.id,
          kind: 'call',
          text: business
            ? 'Spoke with the owner. Current policy renews soon, premium went up about 18% last year.'
            : 'Short call. Currently insured, unhappy with the last renewal increase. Two drivers in the household.',
        })
      if (['quoted', 'negotiation', 'won', 'lost'].includes(stage))
        notes.push({
          id: `n_${leads.length}_2`,
          at: iso(addDays(createdAt, 4)),
          author_id: agent.id,
          kind: 'email',
          text: 'Sent two quotes side by side with coverage differences highlighted.',
        })
      if (stage === 'negotiation')
        notes.push({
          id: `n_${leads.length}_3`,
          at: iso(updatedAt),
          author_id: agent.id,
          kind: 'call',
          text: 'Likes the bundle. Asked whether a higher deductible brings the price under budget.',
        })
      const nextAt = OPEN_STAGES.includes(stage) ? addDays(now, Math.floor(r() * 9) - 3) : null
      leads.push({
        id: `l_${leads.length + 1}`,
        name: person,
        company,
        ...contact(company ?? person),
        city: pick(CITIES),
        source: sources[i % sources.length]!,
        line,
        stage,
        agent_id: agent.id,
        est_premium: between(lo, hi),
        created_at: iso(createdAt),
        updated_at: iso(updatedAt),
        next_step: nextAt ? pick(NEXT_STEPS[stage]) : null,
        next_step_at: nextAt ? day(nextAt) : null,
        lost_reason: stage === 'lost' ? pick(LOST_REASONS) : null,
        notes,
        client_id: null,
      })
    }
  }

  // Monthly goals for the last four months, so progress has a history.
  const goals: Goal[] = []
  for (const agent of agents) {
    const s = strength[agent.id] ?? 1
    const base = agent.team_id === 't_commercial' ? 34000 : 12000
    for (let m = 3; m >= 0; m--) {
      goals.push({
        agent_id: agent.id,
        month: day(startOfMonth(subMonths(now, m))),
        premium: Math.round((base * (0.85 + s * 0.3)) / 500) * 500,
        policies: Math.round(5 * (0.8 + s * 0.4)),
      })
    }
  }

  return {
    agency: { name: 'Harborline Insurance Group', city: 'Portland, Maine' },
    teams: [
      { id: 't_personal', name: 'Personal lines', manager_id: 'u_marco' },
      { id: 't_commercial', name: 'Commercial lines', manager_id: 'u_priya' },
    ],
    users: USERS,
    carriers: CARRIERS,
    leads,
    clients,
    policies,
    goals,
    statements: [],
  }
}
