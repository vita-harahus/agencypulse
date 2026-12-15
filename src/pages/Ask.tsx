import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowUp, ShieldCheck, Sparkles } from 'lucide-react'
import { useAppData, useMe } from '@/store/AppData'
import { ask, SUGGESTED, type Answer } from '@/lib/ask'
import { ROLE_LABEL } from '@/lib/labels'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/field'
import { PageHeader } from '@/components/layout/AppShell'

interface Turn {
  q: string
  a: Answer
}

export default function Ask() {
  const me = useMe()
  const { scoped, db, now } = useAppData()
  const [turns, setTurns] = useState<Turn[]>([])
  const [q, setQ] = useState('')
  const end = useRef<HTMLDivElement>(null)
  const [params, setParams] = useSearchParams()

  useEffect(() => {
    end.current?.scrollIntoView?.({ behavior: 'smooth', block: 'end' })
  }, [turns])

  const send = (text: string) => {
    if (!text.trim()) return
    setTurns((t) => [...t, { q: text.trim(), a: ask(text, scoped, me, db.users, now) }])
    setQ('')
  }
  // A question can arrive from the Copilot or the command palette as ?q=.
  const incoming = params.get('q')
  const [seen, setSeen] = useState<string | null>(null)
  if (incoming !== seen) {
    setSeen(incoming)
    if (incoming) setTurns((t) => [...t, { q: incoming, a: ask(incoming, scoped, me, db.users, now) }])
  }
  useEffect(() => {
    if (incoming) setParams({}, { replace: true })
  }, [incoming, setParams])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    send(q)
  }

  return (
    <div className="mx-auto max-w-[820px]">
      <PageHeader title="Ask the dashboard" description="Plain questions, answered from live numbers." />
      <p className="mb-5 flex items-center gap-2 rounded-xl bg-brand-50 px-3.5 py-2.5 text-[12.5px] text-ink-2">
        <ShieldCheck className="size-4 shrink-0 text-brand-ink" />
        Answers use only what you can see as {ROLE_LABEL[me.role].toLowerCase()}. Another team's numbers stay hidden.
      </p>

      <div className="space-y-4">
        {turns.map((t, i) => (
          <div key={i} className="space-y-2">
            <div className="flex justify-end">
              <p className="max-w-[85%] rounded-2xl rounded-br-md bg-night px-4 py-2.5 text-[13.5px] text-on-night">
                {t.q}
              </p>
            </div>
            <Card className="max-w-[92%] p-4">
              <p className="flex items-start gap-2 text-[14px] leading-snug">
                <Sparkles className="mt-0.5 size-4 shrink-0 text-brand-ink" />
                <Typed text={t.a.text} animate={i === turns.length - 1} />
              </p>
              {t.a.rows && t.a.rows.length > 0 && (
                <ul className="mt-3 divide-y divide-line-2 rounded-lg border border-line-2">
                  {t.a.rows.map((r) => (
                    <li key={r.label} className="flex items-center justify-between gap-3 px-3 py-2 text-[13px]">
                      <span className="min-w-0 truncate text-ink-2">{r.label}</span>
                      <span className="num shrink-0 text-right font-semibold">{r.value}</span>
                    </li>
                  ))}
                </ul>
              )}
              {t.a.link && (
                <Link
                  to={t.a.link.to}
                  className="mt-3 inline-block text-[13px] font-medium text-brand-ink hover:underline"
                >
                  {t.a.link.label} →
                </Link>
              )}
            </Card>
          </div>
        ))}
        <div ref={end} />
      </div>

      {turns.length === 0 && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {SUGGESTED.map((s) => (
            <button
              key={s}
              onClick={() => send(s)}
              className="rounded-xl border border-line bg-surface px-4 py-3 text-left text-[13.5px] shadow-card transition hover:border-brand hover:ring-2 hover:ring-brand-100"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      <form
        onSubmit={submit}
        className="sticky bottom-4 mt-5 flex items-center gap-2 rounded-full border border-line bg-surface p-1.5 pl-3 shadow-pop"
      >
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="e.g. How much home premium did we write last month?"
          className="border-0 shadow-none focus:ring-0"
          aria-label="Your question"
        />
        <Button type="submit" size="icon" aria-label="Ask" disabled={!q.trim()} className="shrink-0">
          <ArrowUp />
        </Button>
      </form>
      {turns.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {SUGGESTED.filter((s) => !turns.some((t) => t.q === s))
            .slice(0, 3)
            .map((s) => (
              <button
                key={s}
                onClick={() => send(s)}
                className="rounded-full bg-line-2 px-3 py-1 text-[12px] text-ink-2 hover:bg-line"
              >
                {s}
              </button>
            ))}
        </div>
      )}
    </div>
  )
}

/** Reveals the newest answer word by word, the way a model streams it. */
function Typed({ text, animate }: { text: string; animate: boolean }) {
  const words = text.split(' ')
  const [n, setN] = useState(animate ? 0 : words.length)
  useEffect(() => {
    if (n >= words.length) return
    const id = window.setTimeout(() => setN((x) => x + 1), 28)
    return () => window.clearTimeout(id)
  }, [n, words.length])
  return (
    <span>
      {words.slice(0, n).join(' ')}
      {n < words.length && <span className="ml-0.5 inline-block h-[1em] w-[2px] animate-pulse bg-brand align-[-2px]" />}
    </span>
  )
}
