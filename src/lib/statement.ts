import { format, isSameMonth, parseISO } from 'date-fns'
import type { Carrier, Db, StatementLine } from './types'

export type Cell = string | number | boolean | Date | null | undefined
export type Field = 'policy_number' | 'insured' | 'premium' | 'commission'

/**
 * Every carrier names its columns differently. These are the names seen in real
 * statements; in production an AI model handles the ones this list misses.
 */
const SYNONYMS: Record<Field, string[]> = {
  policy_number: ['policy number', 'policy no', 'policy #', 'pol no', 'pol #', 'policy', 'contract'],
  insured: ['named insured', 'insured name', 'insured', 'client', 'customer', 'account name'],
  premium: ['written premium', 'premium amount', 'gross premium', 'premium', 'prem'],
  commission: ['commission amount', 'comm amt', 'commission paid', 'commission', 'comm'],
}

const norm = (s: string) => s.toLowerCase().replace(/[_.]/g, ' ').replace(/\s+/g, ' ').trim()

export function mapColumns(headers: string[]): Record<Field, number | null> {
  const out: Record<Field, number | null> = { policy_number: null, insured: null, premium: null, commission: null }
  const taken = new Set<number>()
  // Longer names first, so "commission amount" is not taken by the shorter "comm".
  const all = (Object.keys(SYNONYMS) as Field[])
    .flatMap((f) => SYNONYMS[f].map((s) => [f, s] as const))
    .sort((a, b) => b[1].length - a[1].length)
  for (const [field, syn] of all) {
    if (out[field] !== null) continue
    const i = headers.findIndex((h, idx) => !taken.has(idx) && norm(h).includes(syn))
    if (i >= 0) {
      out[field] = i
      taken.add(i)
    }
  }
  return out
}

export function toNumber(v: Cell): number | null {
  if (typeof v === 'number') return v
  if (typeof v !== 'string' || v.trim() === '') return null
  const negative = /^\(.*\)$/.test(v.trim())
  const n = Number(v.replace(/[^0-9.-]/g, ''))
  if (!Number.isFinite(n)) return null
  return negative ? -Math.abs(n) : n
}

/** Splits CSV text, keeping commas and line breaks inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"'
        i++
      } else if (ch === '"') quoted = false
      else cell += ch
    } else if (ch === '"') quoted = true
    else if (ch === ',') {
      row.push(cell)
      cell = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else cell += ch
  }
  if (cell !== '' || row.length) {
    row.push(cell)
    rows.push(row)
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ''))
}

/** Finds the header row: carrier files often open with a title block above the table. */
export function splitSheet(rows: Cell[][]) {
  const idx = rows.findIndex((r) => {
    const m = mapColumns(r.map((c) => String(c ?? '')))
    return m.policy_number !== null && (m.commission !== null || m.premium !== null)
  })
  if (idx < 0) return { headers: [] as string[], rows: [] as Cell[][] }
  return { headers: rows[idx].map((c) => String(c ?? '').trim()), rows: rows.slice(idx + 1) }
}

export type Flag = 'unmatched' | 'underpaid' | 'overpaid' | 'missing'
export interface CheckedLine extends StatementLine {
  expected: number
  flag: Flag | null
}

const keyOf = (n: string) => n.toUpperCase().replace(/[^A-Z0-9]/g, '')
const cents = (n: number) => Math.round(n * 100) / 100

/**
 * Compares a carrier's statement with the agency's own policies. Each line should match
 * a policy and pay the agreed rate. Policies written with this carrier in the period that
 * the statement leaves out are flagged as missing.
 */
export function reconcile(db: Db, carrier: Carrier, rows: Cell[][], map: Record<Field, number | null>, period: Date) {
  const byNumber = new Map(db.policies.filter((p) => p.carrier_id === carrier.id).map((p) => [keyOf(p.number), p]))
  const lines: CheckedLine[] = []
  for (const r of rows) {
    const num = map.policy_number === null ? '' : String(r[map.policy_number] ?? '').trim()
    if (!num) continue
    const premium = map.premium === null ? null : toNumber(r[map.premium])
    const paid = (map.commission === null ? null : toNumber(r[map.commission])) ?? 0
    const policy = byNumber.get(keyOf(num)) ?? null
    const base = premium ?? policy?.premium ?? 0
    const expected = cents(base * carrier.commission)
    const tolerance = Math.max(1, expected * 0.01)
    const diff = paid - expected
    lines.push({
      policy_number: num,
      insured: map.insured === null ? '' : String(r[map.insured] ?? ''),
      premium: base,
      commission: paid,
      policy_id: policy?.id ?? null,
      expected,
      flag: !policy ? 'unmatched' : diff < -tolerance ? 'underpaid' : diff > tolerance ? 'overpaid' : null,
    })
  }
  const paidIds = new Set(lines.map((l) => l.policy_id))
  const missing: CheckedLine[] = db.policies
    .filter(
      (p) =>
        p.carrier_id === carrier.id &&
        p.status !== 'cancelled' &&
        isSameMonth(parseISO(p.written_at), period) &&
        !paidIds.has(p.id),
    )
    .map((p) => ({
      policy_number: p.number,
      insured: db.clients.find((c) => c.id === p.client_id)?.name ?? '',
      premium: p.premium,
      commission: 0,
      policy_id: p.id,
      expected: cents(p.premium * carrier.commission),
      flag: 'missing' as const,
    }))
  const all = [...lines, ...missing]
  const expected = cents(all.filter((l) => l.flag !== 'unmatched').reduce((s, l) => s + l.expected, 0))
  const paid = cents(lines.filter((l) => l.flag !== 'unmatched').reduce((s, l) => s + l.commission, 0))
  const count = (f: Flag | null) => all.filter((l) => l.flag === f).length
  return {
    lines: all,
    expected,
    paid,
    /** Positive means the carrier owes the agency money. */
    shortfall: cents(expected - paid),
    counts: {
      ok: count(null),
      underpaid: count('underpaid'),
      overpaid: count('overpaid'),
      unmatched: count('unmatched'),
      missing: count('missing'),
    },
  }
}

/**
 * A realistic sample statement for the demo: a title block, the carrier's own column
 * names, and three mistakes carriers really make.
 */
export function sampleStatement(db: Db, carrier: Carrier, period: Date): string {
  const ps = db.policies
    .filter(
      (p) => p.carrier_id === carrier.id && p.status !== 'cancelled' && isSameMonth(parseISO(p.written_at), period),
    )
    .slice(0, 24)
  const out = [
    `${carrier.name} - Agent Commission Statement`,
    `Period,${format(period, 'MMMM yyyy')}`,
    '',
    'Pol #,Named Insured,Written Premium,Comm Amt',
  ]
  ps.forEach((p, i) => {
    if (i === 4) return // left off the statement
    const name = db.clients.find((c) => c.id === p.client_id)?.name ?? ''
    const rate = i === 1 ? carrier.commission - 0.03 : carrier.commission // paid at an old, lower rate
    out.push(`${p.number},"${name}","$${p.premium.toLocaleString('en-US')}",${(p.premium * rate).toFixed(2)}`)
  })
  out.push(`ZZ-99001,"Unknown Insured","$1,250",${(1250 * carrier.commission).toFixed(2)}`) // not the agency's
  return out.join('\n')
}
