import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// Reads the theme colours straight from the stylesheet and checks text pairs against WCAG AA (4.5:1).
const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8')

function themeVars(selector: string) {
  const start = css.indexOf(selector)
  const body = css.slice(css.indexOf('{', start) + 1, css.indexOf('\n}', start))
  const vars: Record<string, string> = {}
  for (const m of body.matchAll(/--([\w-]+):\s*([^;]+);/g)) vars[m[1]] = m[2].trim()
  return vars
}

type Rgb = [number, number, number]

function parse(value: string, under: Rgb): Rgb {
  const hex = value.match(/^#([0-9a-f]{6})$/i)
  if (hex) return [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16)) as Rgb
  const rgb = value.match(/^rgb\((\d+) (\d+) (\d+)(?: \/ ([\d.]+))?\)$/)
  if (!rgb) throw new Error(`Unreadable colour ${value}`)
  const a = rgb[4] ? Number(rgb[4]) : 1
  return [1, 2, 3].map((i, k) => Number(rgb[i]) * a + under[k] * (1 - a)) as Rgb
}

function luminance([r, g, b]: Rgb) {
  const f = (c: number) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
}

function ratio(a: Rgb, b: Rgb) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

const PAIRS: [string, string][] = [
  ['ink', 'canvas'],
  ['ink', 'surface'],
  ['muted', 'surface'],
  ['muted', 'surface-2'],
  ['faint', 'canvas'],
  ['faint', 'surface'],
  ['faint', 'surface-2'],
  ['brand-ink', 'surface'],
  ['brand-ink', 'canvas'],
  ['brand-ink', 'brand-50'],
  ['on-brand', 'brand'],
  ['on-night', 'night'],
  ['st-new', 'st-new-bg'],
  ['st-contacted', 'st-contacted-bg'],
  ['st-quoted', 'st-quoted-bg'],
  ['st-nego', 'st-nego-bg'],
  ['st-won', 'st-won-bg'],
  ['st-lost', 'st-lost-bg'],
  ['danger', 'danger-bg'],
]

describe.each([
  ['dark', ":root,\n[data-theme='dark']"],
  ['light', "[data-theme='light']"],
])('%s theme text contrast', (_name, selector) => {
  const v = themeVars(selector)
  const surface = parse(v.surface, [255, 255, 255])
  it.each(PAIRS)('%s on %s reaches 4.5:1', (fg, bg) => {
    const back = parse(v[bg], surface)
    expect(ratio(parse(v[fg], back), back)).toBeGreaterThanOrEqual(4.5)
  })
})
