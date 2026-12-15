import { describe, expect, it } from 'vitest'
import { seedDb } from '@/lib/seed'
import { forecast, historicRetention, renewalHeat } from '@/lib/forecast'
import { DEFAULT_RULES, matchRule } from '@/lib/automations'
import { sum } from '@/lib/metrics'

const NOW = new Date('2026-12-14T10:00:00')
const db = seedDb(NOW)

describe('forecast', () => {
  const base = { retention: 0.9, winLift: 0, newBizPace: 1 }

  it('gives twelve months that add up', () => {
    const rows = forecast(db, NOW, base)
    expect(rows).toHaveLength(12)
    for (const r of rows) expect(r.total).toBe(r.retained + r.pipeline + r.newBiz)
    expect(sum(rows.map((r) => r.total))).toBeGreaterThan(0)
  })

  it('grows when retention, close rate or pace go up', () => {
    const total = (s: typeof base) => sum(forecast(db, NOW, s).map((r) => r.total))
    const t0 = total(base)
    expect(total({ ...base, retention: 0.95 })).toBeGreaterThan(t0)
    expect(total({ ...base, winLift: 0.1 })).toBeGreaterThan(t0)
    expect(total({ ...base, newBizPace: 1.5 })).toBeGreaterThan(t0)
  })

  it('keeps retention in a sensible range', () => {
    const r = historicRetention(db.policies, NOW)
    expect(r).toBeGreaterThanOrEqual(0.5)
    expect(r).toBeLessThanOrEqual(0.99)
  })

  it('builds a heatmap with a row for each line that renews this year', () => {
    const h = renewalHeat(db.policies, NOW)
    expect(h.rows.length).toBeGreaterThan(0)
    expect(h.rows.length).toBeLessThanOrEqual(5)
    expect(h.rows.every((r) => r.cells.some((v) => v > 0))).toBe(true)
    expect(h.rows.every((r) => r.cells.length === 12)).toBe(true)
    expect(h.max).toBeGreaterThan(0)
  })
})

describe('automations', () => {
  it('previews what each default rule would touch', () => {
    for (const rule of DEFAULT_RULES) {
      const m = matchRule(db, NOW, rule)
      expect(Array.isArray(m)).toBe(true)
      expect(m.every((x) => x.href.startsWith('/'))).toBe(true)
    }
    const renew = DEFAULT_RULES.find((r) => r.trigger === 'renewal_due')!
    expect(matchRule(db, NOW, { ...renew, param: 90 }).length).toBeGreaterThanOrEqual(
      matchRule(db, NOW, { ...renew, param: 30 }).length,
    )
  })
})
