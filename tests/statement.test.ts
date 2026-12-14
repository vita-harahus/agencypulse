import { describe, expect, it } from 'vitest'
import { startOfMonth, subMonths } from 'date-fns'
import { seedDb } from '@/lib/seed'
import { mapColumns, parseCsv, reconcile, sampleStatement, splitSheet, toNumber } from '@/lib/statement'

const NOW = new Date('2026-12-14T10:00:00')
const db = seedDb(NOW)

describe('reading a statement', () => {
  it('keeps commas inside quoted cells', () => {
    expect(parseCsv('a,"b, c",d\n1,"$1,250",3')).toEqual([
      ['a', 'b, c', 'd'],
      ['1', '$1,250', '3'],
    ])
  })

  it('reads money in carrier formats', () => {
    expect(toNumber('$1,250.50')).toBe(1250.5)
    expect(toNumber('(45.00)')).toBe(-45)
    expect(toNumber('')).toBeNull()
  })

  it('maps different column names to the same fields', () => {
    expect(mapColumns(['Pol #', 'Named Insured', 'Written Premium', 'Comm Amt'])).toEqual({
      policy_number: 0,
      insured: 1,
      premium: 2,
      commission: 3,
    })
    expect(mapColumns(['Policy Number', 'Client', 'Commission Amount', 'Premium Amount'])).toEqual({
      policy_number: 0,
      insured: 1,
      premium: 3,
      commission: 2,
    })
  })

  it('skips the title block above the table', () => {
    const { headers, rows } = splitSheet(parseCsv('Carrier statement\nPeriod,May\n\nPol #,Insured,Comm\nX1,A,10'))
    expect(headers).toEqual(['Pol #', 'Insured', 'Comm'])
    expect(rows).toHaveLength(1)
  })
})

describe('checking it against our policies', () => {
  it('finds the underpaid line, the missing policy and the line that is not ours', () => {
    const carrier = db.carriers.find((c) => c.id === 'c_northstar')!
    const period = startOfMonth(subMonths(NOW, 1))
    const { headers, rows } = splitSheet(parseCsv(sampleStatement(db, carrier, period)))
    const r = reconcile(db, carrier, rows, mapColumns(headers), period)
    expect(r.counts.underpaid).toBe(1)
    expect(r.counts.missing).toBeGreaterThanOrEqual(1)
    expect(r.counts.unmatched).toBe(1)
    expect(r.shortfall).toBeGreaterThan(0)
  })
})
