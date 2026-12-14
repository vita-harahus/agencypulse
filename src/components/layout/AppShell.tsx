import { Suspense, useState, type ReactNode } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  CalendarClock,
  Columns3,
  FileSpreadsheet,
  Gauge,
  LogOut,
  Menu,
  RotateCcw,
  Sparkles,
  Target,
  UsersRound,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { useAppData, useMe } from '@/store/AppData'
import { can } from '@/lib/scope'
import { ROLE_LABEL } from '@/lib/labels'
import { overdueFollowUps, renewalsDue } from '@/lib/metrics'
import type { Role } from '@/lib/types'
import { cn } from '@/lib/utils'
import { Avatar } from '@/components/ui/misc'
import { Logo } from './Logo'

const NAV: { to: string; label: string; icon: typeof Gauge; show: (r: Role) => boolean }[] = [
  { to: '/', label: 'Dashboard', icon: Gauge, show: () => true },
  { to: '/pipeline', label: 'Pipeline', icon: Columns3, show: () => true },
  { to: '/clients', label: 'Clients', icon: UsersRound, show: () => true },
  { to: '/renewals', label: 'Renewals', icon: CalendarClock, show: () => true },
  { to: '/ask', label: 'Ask the dashboard', icon: Sparkles, show: () => true },
  { to: '/team', label: 'Team & goals', icon: Target, show: can.seeTeam },
  { to: '/commissions', label: 'Commissions', icon: FileSpreadsheet, show: can.importStatements },
]

const ROLE_PILL: Record<Role, string> = {
  owner: 'bg-accent/20 text-accent',
  manager: 'bg-white/15 text-white',
  agent: 'bg-brand/40 text-brand-100',
}

export function RolePill({ role, className }: { role: Role; className?: string }) {
  return (
    <span
      className={cn(
        'rounded-md px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide',
        ROLE_PILL[role],
        className,
      )}
    >
      {ROLE_LABEL[role]}
    </span>
  )
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const me = useMe()
  const { scoped, now, db, signOut, resetDemo } = useAppData()
  const navigate = useNavigate()
  const badges: Record<string, number> = {
    '/pipeline': overdueFollowUps(scoped.leads, now).length,
    '/renewals': renewalsDue(scoped.policies, now, 30).length,
  }
  const team = scoped.teams.find((t) => t.id === me.team_id)

  return (
    <div className="flex h-full flex-col text-white/80">
      <div className="flex h-16 items-center px-5">
        <Logo light />
      </div>
      <div className="mx-3 mb-4 rounded-xl bg-white/[0.06] px-3 py-2.5 ring-1 ring-white/10">
        <p className="truncate text-[13px] font-semibold text-white">{db.agency.name}</p>
        <p className="truncate text-[11.5px] text-white/55">{team ? team.name : `${db.agency.city} · whole agency`}</p>
      </div>
      <nav className="flex-1 space-y-0.5 px-3">
        {NAV.filter((n) => n.show(me.role)).map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.to === '/'}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13.5px] font-medium transition-colors',
                isActive ? 'bg-white text-night' : 'hover:bg-white/[0.07] hover:text-white',
              )
            }
          >
            {({ isActive }) => (
              <>
                <n.icon className={cn('size-[18px]', isActive ? 'text-brand' : 'text-white/50')} strokeWidth={1.8} />
                <span className="flex-1">{n.label}</span>
                {badges[n.to] ? (
                  <span
                    className={cn(
                      'num rounded-md px-1.5 text-[11px] font-semibold',
                      isActive ? 'bg-accent-bg text-accent' : 'bg-accent text-night',
                    )}
                    title={n.to === '/pipeline' ? 'Overdue follow-ups' : 'Renewals in the next 30 days'}
                  >
                    {badges[n.to]}
                  </span>
                ) : null}
              </>
            )}
          </NavLink>
        ))}
      </nav>
      <div className="mx-3 mb-3 rounded-xl border border-dashed border-white/15 p-3 text-[12px] text-white/55">
        <p className="font-medium text-white/80">Demo agency</p>
        <p className="mt-0.5">Made-up people and numbers. Changes stay in this browser.</p>
        <button
          className="mt-2 inline-flex items-center gap-1 font-medium text-accent hover:underline"
          onClick={() => {
            resetDemo()
            toast.success('Demo data restored')
          }}
        >
          <RotateCcw className="size-3" /> Reset demo
        </button>
      </div>
      <div className="flex items-center gap-2.5 border-t border-white/10 px-4 py-3">
        <Avatar name={me.full_name} size={32} />
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate text-[13px] font-semibold text-white">{me.full_name}</p>
          <RolePill role={me.role} className="mt-0.5 inline-block" />
        </div>
        <button
          className="rounded-md p-1.5 text-white/50 hover:bg-white/10 hover:text-white"
          title="Sign out"
          aria-label="Sign out"
          onClick={() => {
            signOut()
            navigate('/login')
          }}
        >
          <LogOut className="size-4" />
        </button>
      </div>
    </div>
  )
}

export function AppShell() {
  const [open, setOpen] = useState(false)
  return (
    <div className="min-h-screen lg:pl-[252px]">
      <aside className="fixed inset-y-0 left-0 hidden w-[252px] bg-night lg:block">
        <Sidebar />
      </aside>

      <header className="sticky top-0 z-30 flex h-14 items-center justify-between bg-night px-4 lg:hidden">
        <button
          className="-ml-1 rounded-md p-1.5 text-white hover:bg-white/10"
          onClick={() => setOpen(true)}
          aria-label="Open menu"
        >
          <Menu className="size-5" />
        </button>
        <Logo light />
        <span className="w-8" />
      </header>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-night/50" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[280px] max-w-[85vw] bg-night shadow-pop">
            <button
              className="absolute right-3 top-4 rounded-md p-1.5 text-white hover:bg-white/10"
              onClick={() => setOpen(false)}
              aria-label="Close menu"
            >
              <X className="size-5" />
            </button>
            <Sidebar onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}

      <main className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
        <Suspense fallback={<div className="py-10 text-[13px] text-muted">Loading…</div>}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  )
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-[22px] font-semibold tracking-[-0.02em] sm:text-2xl">{title}</h1>
        {description && <p className="mt-1 text-[13.5px] text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}
