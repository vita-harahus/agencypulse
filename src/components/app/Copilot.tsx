import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowUp, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useCopilotHints } from './useCopilotHints'

const PAGE_PROMPTS: Record<string, string[]> = {
  '/': ['Who is closest to their goal?', 'How much premium did we write this month?'],
  '/pipeline': ['What follow-ups are overdue?', 'Which lead source converts best?'],
  '/renewals': ['Which renewals are due in the next 30 days?'],
  '/clients': ['Which renewals are due in the next 30 days?'],
  '/forecast': ['Which renewals are due in the next 30 days?', 'How much premium did we write this month?'],
  '/automations': ['What follow-ups are overdue?', 'Which open leads are untouched?'],
}

export function Copilot() {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const hints = useCopilotHints()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const prompts = PAGE_PROMPTS[pathname] ?? PAGE_PROMPTS['/']

  const ask = (text: string) => {
    if (!text.trim()) return
    setOpen(false)
    setQ('')
    navigate(`/ask?q=${encodeURIComponent(text.trim())}`)
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    ask(q)
  }

  return (
    <>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? 'Close assistant' : 'Open assistant'}
        title="Copilot"
        className="ai-ring fixed bottom-5 right-5 z-40 flex size-14 items-center justify-center rounded-full bg-surface shadow-pop transition hover:-translate-y-0.5 active:scale-95"
      >
        <span className="orb size-10 rounded-full" />
        {hints.length > 0 && (
          <span className="num absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full bg-brand text-[11px] font-semibold text-on-brand ring-2 ring-surface">
            {hints.length}
          </span>
        )}
      </button>

      <div
        className={cn(
          'glass fixed bottom-20 right-3 z-40 flex max-h-[70vh] w-[calc(100vw-24px)] max-w-[380px] origin-bottom-right flex-col overflow-hidden rounded-[22px] bg-surface/95 shadow-pop backdrop-blur-xl transition duration-300 sm:right-5',
          open ? 'scale-100 opacity-100' : 'pointer-events-none scale-95 opacity-0',
        )}
        role="dialog"
        aria-label="Copilot"
        aria-hidden={!open}
      >
        <div className="flex items-center gap-3 border-b border-line px-4 py-3.5">
          <span className="orb size-7 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-semibold">Copilot</p>
            <p className="text-[11.5px] text-muted">Reads your live numbers, suggests the next step</p>
          </div>
          <button
            onClick={() => setOpen(false)}
            className="rounded-full p-1.5 text-faint hover:bg-line-2 hover:text-ink"
            aria-label="Close"
            tabIndex={open ? 0 : -1}
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="scrollbar-thin flex-1 space-y-2 overflow-y-auto p-3">
          {hints.length === 0 && (
            <p className="px-2 py-6 text-center text-[13px] text-muted">All clear. Nothing urgent right now.</p>
          )}
          {hints.map((h) => (
            <div key={h.id} className="rounded-2xl bg-surface-2 p-3.5 ring-1 ring-line">
              <p className="flex items-center gap-2 text-[13px] font-semibold">
                <h.icon className="size-4 text-brand-ink" /> {h.title}
              </p>
              <p className="mt-1 text-[12.5px] leading-relaxed text-ink-2">{h.text}</p>
              <Link
                to={h.to}
                onClick={() => setOpen(false)}
                tabIndex={open ? 0 : -1}
                className="mt-2 inline-flex text-[12.5px] font-medium text-brand-ink hover:underline"
              >
                {h.cta} →
              </Link>
            </div>
          ))}
          <div className="flex flex-wrap gap-1.5 pt-1">
            {prompts.map((p) => (
              <button
                key={p}
                onClick={() => ask(p)}
                tabIndex={open ? 0 : -1}
                className="rounded-full bg-line-2 px-3 py-1.5 text-left text-[12px] text-ink-2 ring-1 ring-line transition hover:text-ink hover:ring-brand/40"
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={submit} className="flex items-center gap-2 border-t border-line p-3">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Ask about your numbers…"
            tabIndex={open ? 0 : -1}
            className="h-10 min-w-0 flex-1 rounded-full bg-line-2 px-4 text-[13px] outline-none ring-1 ring-line placeholder:text-faint focus:ring-brand/50"
          />
          <button
            type="submit"
            aria-label="Ask"
            tabIndex={open ? 0 : -1}
            className="btn-metal flex size-10 shrink-0 items-center justify-center rounded-full"
          >
            <ArrowUp className="size-4" />
          </button>
        </form>
      </div>
    </>
  )
}
