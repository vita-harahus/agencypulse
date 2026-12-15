import { useMemo, useState } from 'react'
import * as D from '@radix-ui/react-dialog'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Building2, CornerDownLeft, Search, Sparkles, UserRound } from 'lucide-react'
import { useAppData } from '@/store/AppData'
import { SUGGESTED } from '@/lib/ask'
import { cn } from '@/lib/utils'

interface Item {
  id: string
  group: string
  label: string
  hint?: string
  icon: typeof Search
  to: string
}

const PAGES: Omit<Item, 'group' | 'icon'>[] = [
  { id: 'p-dash', label: 'Dashboard', to: '/' },
  { id: 'p-pipe', label: 'Pipeline', to: '/pipeline' },
  { id: 'p-over', label: 'Overdue follow-ups', to: '/pipeline?view=overdue' },
  { id: 'p-cli', label: 'Clients', to: '/clients' },
  { id: 'p-ren', label: 'Renewals', to: '/renewals' },
  { id: 'p-ask', label: 'Ask the dashboard', to: '/ask' },
  { id: 'p-fc', label: 'Forecast', to: '/forecast' },
  { id: 'p-auto', label: 'Automations', to: '/automations' },
]

export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { scoped } = useAppData()
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)

  const items = useMemo<Item[]>(() => {
    const t = q.trim().toLowerCase()
    const match = (s: string) => !t || s.toLowerCase().includes(t)
    const pages = PAGES.filter((p) => match(p.label)).map((p) => ({ ...p, group: 'Go to', icon: ArrowRight }))
    const leads = t
      ? scoped.leads
          .filter((l) => match(l.name) || match(l.company ?? ''))
          .slice(0, 5)
          .map((l) => ({
            id: l.id,
            group: 'Leads',
            label: l.name,
            hint: l.company ?? l.city,
            icon: UserRound,
            to: `/leads/${l.id}`,
          }))
      : []
    const clients = t
      ? scoped.clients
          .filter((c) => match(c.name))
          .slice(0, 5)
          .map((c) => ({
            id: c.id,
            group: 'Clients',
            label: c.name,
            hint: c.city,
            icon: Building2,
            to: `/clients/${c.id}`,
          }))
      : []
    const asks = t
      ? [
          {
            id: 'ask-q',
            group: 'Ask AI',
            label: `Ask: “${q.trim()}”`,
            icon: Sparkles,
            to: `/ask?q=${encodeURIComponent(q.trim())}`,
          },
        ]
      : SUGGESTED.slice(0, 3).map((s, i) => ({
          id: `ask-${i}`,
          group: 'Ask AI',
          label: s,
          icon: Sparkles,
          to: `/ask?q=${encodeURIComponent(s)}`,
        }))
    return [...asks, ...pages, ...leads, ...clients]
  }, [q, scoped])

  const go = (it: Item | undefined) => {
    if (!it) return
    onOpenChange(false)
    setQ('')
    navigate(it.to)
  }

  let lastGroup = ''
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm" />
        <D.Content
          aria-describedby={undefined}
          className="glass fixed left-1/2 top-[12vh] z-50 w-[calc(100vw-24px)] max-w-xl -translate-x-1/2 overflow-hidden rounded-[22px] bg-surface shadow-pop"
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              setActive((a) => Math.min(a + 1, items.length - 1))
            } else if (e.key === 'ArrowUp') {
              e.preventDefault()
              setActive((a) => Math.max(a - 1, 0))
            } else if (e.key === 'Enter') {
              e.preventDefault()
              go(items[active])
            }
          }}
        >
          <D.Title className="sr-only">Search and commands</D.Title>
          <div className="flex items-center gap-3 border-b border-line px-5">
            <Search className="size-4 shrink-0 text-muted" />
            <input
              autoFocus
              value={q}
              onChange={(e) => {
                setQ(e.target.value)
                setActive(0)
              }}
              placeholder="Search leads, clients, pages or ask anything…"
              className="h-14 min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-faint"
            />
          </div>
          <ul className="scrollbar-thin max-h-[55vh] overflow-y-auto p-2">
            {items.length === 0 && <li className="px-3 py-8 text-center text-[13px] text-muted">Nothing found.</li>}
            {items.map((it, i) => {
              const head = it.group !== lastGroup
              lastGroup = it.group
              return (
                <li key={it.id}>
                  {head && (
                    <p className="px-3 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-faint">
                      {it.group}
                    </p>
                  )}
                  <button
                    onMouseEnter={() => setActive(i)}
                    onClick={() => go(it)}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13.5px] transition-colors',
                      i === active ? 'bg-line-2 text-ink ring-1 ring-line' : 'text-ink-2',
                    )}
                  >
                    <it.icon
                      className={cn('size-4 shrink-0', it.group === 'Ask AI' ? 'text-brand-ink' : 'text-muted')}
                    />
                    <span className="min-w-0 flex-1 truncate">{it.label}</span>
                    {it.hint && <span className="hidden truncate text-[12px] text-faint sm:inline">{it.hint}</span>}
                    {i === active && <CornerDownLeft className="size-3.5 shrink-0 text-faint" />}
                  </button>
                </li>
              )
            })}
          </ul>
        </D.Content>
      </D.Portal>
    </D.Root>
  )
}
