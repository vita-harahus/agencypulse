import { Search } from 'lucide-react'
import { LINES, LINE_LABEL } from '@/lib/labels'
import type { Line, User } from '@/lib/types'
import { Input, Select } from '@/components/ui/field'

export type QuickView = 'open' | 'overdue' | 'stale' | 'closed'
export interface LeadFilterState {
  q: string
  agent: string
  line: Line | ''
  view: QuickView
}

const VIEWS: { id: QuickView; label: string }[] = [
  { id: 'open', label: 'All open' },
  { id: 'overdue', label: 'Overdue' },
  { id: 'stale', label: 'No touch 7d+' },
  { id: 'closed', label: 'Won & lost' },
]

export function LeadFilters({
  value,
  onChange,
  agents,
  counts,
}: {
  value: LeadFilterState
  onChange: (v: LeadFilterState) => void
  agents: User[]
  counts: Record<QuickView, number>
}) {
  return (
    <div className="mb-4 space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {VIEWS.map((v) => (
          <button
            key={v.id}
            onClick={() => onChange({ ...value, view: v.id })}
            className={
              value.view === v.id
                ? 'rounded-full bg-night px-3 py-1.5 text-[12.5px] font-semibold text-on-night'
                : 'rounded-full border border-line bg-surface px-3 py-1.5 text-[12.5px] font-medium text-ink-2 hover:border-faint'
            }
          >
            {v.label} <span className="num ml-0.5 opacity-60">{counts[v.id]}</span>
          </button>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_180px_160px]">
        <div className="relative min-w-0">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
          <Input
            value={value.q}
            onChange={(e) => onChange({ ...value, q: e.target.value })}
            placeholder="Search name, company, city"
            className="pl-9"
            aria-label="Search leads"
          />
        </div>
        {agents.length > 1 ? (
          <Select
            value={value.agent}
            onChange={(e) => onChange({ ...value, agent: e.target.value })}
            aria-label="Agent"
          >
            <option value="">All agents</option>
            {agents.map((a) => (
              <option key={a.id} value={a.id}>
                {a.full_name}
              </option>
            ))}
          </Select>
        ) : (
          <span className="hidden sm:block" />
        )}
        <Select
          value={value.line}
          onChange={(e) => onChange({ ...value, line: e.target.value as Line | '' })}
          aria-label="Line of business"
        >
          <option value="">All lines</option>
          {LINES.map((l) => (
            <option key={l} value={l}>
              {LINE_LABEL[l]}
            </option>
          ))}
        </Select>
      </div>
    </div>
  )
}
