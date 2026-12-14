import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { format, formatDistanceToNowStrict, parseISO } from 'date-fns'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

const money0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
const compact = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 1,
})
const pct = new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 0 })

export const formatMoney = (n: number) => money0.format(n)
export const formatCompactMoney = (n: number) => (Math.abs(n) < 1000 ? money0.format(n) : compact.format(n))
export const formatPct = (n: number) => pct.format(n)
export const formatDate = (iso: string) => format(parseISO(iso), 'MMM d, yyyy')
export const formatShortDate = (iso: string) => format(parseISO(iso), 'MMM d')
export const daysText = (n: number) => (n === 1 ? '1 day' : `${n} days`)
export const timeAgo = (iso: string) => `${formatDistanceToNowStrict(parseISO(iso))} ago`

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('')
}

let counter = 0
export function uid(prefix = 'id') {
  counter += 1
  return `${prefix}_${Date.now().toString(36)}${counter.toString(36)}`
}
