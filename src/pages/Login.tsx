import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { ArrowRight, BarChart3, FileSpreadsheet, ShieldCheck, Sparkles } from 'lucide-react'
import { useAppData } from '@/store/AppData'
import { DEMO_PASSWORD } from '@/lib/seed'
import { ROLE_LABEL } from '@/lib/labels'
import type { Role } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Field, Input } from '@/components/ui/field'
import { Avatar } from '@/components/ui/misc'
import { Logo } from '@/components/layout/Logo'

const ROLE_HINT: Record<Role, string> = {
  owner: 'Sees the whole agency, commissions and every team',
  manager: 'Sees and coaches one team, sets its goals',
  agent: 'Sees only their own leads, clients and goal',
}

const POINTS = [
  { icon: BarChart3, text: 'Premium, pipeline and renewals on one live dashboard' },
  { icon: ShieldCheck, text: 'Each role sees only its own book of business' },
  { icon: FileSpreadsheet, text: 'Carrier commission statements checked against your policies' },
  { icon: Sparkles, text: 'Ask the dashboard a question in plain English' },
]

export default function Login() {
  const { db, user, signIn } = useAppData()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)

  if (user) return <Navigate to="/" replace />

  const go = (e: string, p: string) => {
    const err = signIn(e, p)
    if (err) setError(err)
    else navigate('/')
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    go(email, password)
  }

  const roles: Role[] = ['owner', 'manager', 'agent']

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden overflow-hidden bg-night px-12 py-12 text-white lg:flex lg:flex-col">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-40 -top-40 size-[520px] rounded-full bg-brand/40 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-48 -left-24 size-[420px] rounded-full bg-accent/20 blur-3xl"
        />
        <div className="relative">
          <Logo light />
        </div>
        <div className="relative mt-auto max-w-[520px]">
          <p className="text-[13px] font-semibold uppercase tracking-[0.14em] text-accent">Insurance agency CRM</p>
          <h1 className="mt-3 text-[40px] font-semibold leading-[1.08] tracking-[-0.03em]">
            Know where every policy, lead and renewal stands, today.
          </h1>
          <ul className="mt-8 space-y-3.5">
            {POINTS.map((p) => (
              <li key={p.text} className="flex items-center gap-3 text-[14.5px] text-white/80">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white/10">
                  <p.icon className="size-4 text-brand-100" />
                </span>
                {p.text}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative mt-12 text-[12px] text-white/40">
          Demo of a ready-made product. {db.agency.name} and its people are made up.
        </p>
      </section>

      <section className="flex flex-col justify-center px-5 py-10 sm:px-10">
        <div className="mx-auto w-full max-w-[440px]">
          <div className="lg:hidden">
            <Logo />
          </div>
          <h2 className="mt-8 text-2xl font-semibold tracking-[-0.02em] lg:mt-0">Sign in</h2>
          <p className="mt-1 text-[13.5px] text-muted">Pick a demo person below, no sign-up needed.</p>

          <div className="mt-6 space-y-5">
            {roles.map((r) => (
              <div key={r}>
                <div className="mb-2 flex items-baseline justify-between gap-3">
                  <p className="text-[12px] font-semibold uppercase tracking-wide text-ink-2">{ROLE_LABEL[r]}</p>
                  <p className="truncate text-[12px] text-muted">{ROLE_HINT[r]}</p>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {db.users
                    .filter((u) => u.role === r)
                    .slice(0, r === 'agent' ? 4 : 2)
                    .map((u) => (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => go(u.email, DEMO_PASSWORD)}
                        className="group flex min-w-0 items-center gap-2.5 rounded-xl border border-line bg-surface px-3 py-2.5 text-left shadow-card transition hover:border-brand hover:ring-2 hover:ring-brand-100"
                      >
                        <Avatar name={u.full_name} size={30} />
                        <span className="min-w-0 flex-1 leading-tight">
                          <span className="block truncate text-[13.5px] font-semibold">{u.full_name}</span>
                          <span className="block truncate text-[12px] text-muted">{u.title}</span>
                        </span>
                        <ArrowRight className="size-4 shrink-0 text-faint transition group-hover:translate-x-0.5 group-hover:text-brand" />
                      </button>
                    ))}
                </div>
              </div>
            ))}
          </div>

          <div className="my-7 flex items-center gap-3 text-[12px] text-faint">
            <span className="h-px flex-1 bg-line" /> or with email <span className="h-px flex-1 bg-line" />
          </div>

          <form onSubmit={submit} className="space-y-3">
            <Field label="Email">
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="rachel@harborline.demo"
                autoComplete="username"
              />
            </Field>
            <Field label="Password">
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={DEMO_PASSWORD}
                autoComplete="current-password"
              />
            </Field>
            {error && <p className="text-[13px] text-danger">{error}</p>}
            <Button type="submit" className="w-full">
              Sign in
            </Button>
          </form>
          <p className="mt-4 text-center text-[12px] text-muted">
            Every demo account uses the password <span className="font-mono text-ink-2">{DEMO_PASSWORD}</span>
          </p>
        </div>
      </section>
    </div>
  )
}
