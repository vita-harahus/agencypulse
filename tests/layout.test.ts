import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * Nothing may scroll sideways at any width. Real layout needs a browser, so this
 * guard catches the usual causes in the source: sideways scroll areas and fixed
 * widths wider than a phone that are not limited to large screens.
 */
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f)
    return statSync(p).isDirectory() ? files(p) : p.endsWith('.tsx') ? [p] : []
  })

describe('no horizontal scroll', () => {
  const sources = files('src').map((f) => [f, readFileSync(f, 'utf8')] as const)

  it('has no sideways scroll containers', () => {
    for (const [f, s] of sources) expect(s, f).not.toMatch(/overflow-x-(auto|scroll)/)
  })

  it('has no fixed widths wider than a phone outside large-screen classes', () => {
    for (const [f, s] of sources) {
      const wide = [...s.matchAll(/(?<![a-z0-9:-])(?:min-)?w-\[(\d+)px\]/g)].filter((m) => Number(m[1]) > 340)
      expect(
        wide.map((m) => m[0]),
        f,
      ).toEqual([])
    }
  })
})
