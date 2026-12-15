import { Suspense, useEffect, useState, type ReactNode } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  CalendarClock,
  TrendingUp,
  Workflow,
  Columns3,
  FileSpreadsheet,
  Gauge,
  LogOut,
  Menu,
  Moon,
  Search,
  Sun,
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
import { CommandPalette } from '@/components/app/CommandPalette'
import { useCommandPalette } from '@/components/app/useCommandPalette'
import { Copilot } from '@/components/app/Copilot'
import { useTheme } from '@/lib/theme'
import { Logo } from './Logo'

const NAV: { to: string; label: string; icon: typeof Gauge; show: (r: Role) => boolean }[] = [
  { to: '/', label: 'Dashboard', icon: Gauge, show: () => true },
  { to: '/pipeline', label: 'Pipeline', icon: Columns3, show: () => true },
  { to: '/clients', label: 'Clients', icon: UsersRound, show: () => true },
  { to: '/renewals', label: 'Renewals', icon: CalendarClock, show: () => true },
  { to: '/forecast', label: 'Forecast', icon: TrendingUp, show: () => true },
  { to: '/automations', label: 'Automations', icon: Workflow, show: () => true },
  { to: '/ask', label: 'Ask the dashboard', icon: Sparkles, show: () => true },
  { to: '/team', label: 'Team & goals', icon: Target, show: can.seeTeam },
  { to: '/commissions', label: 'Commissions', icon: FileSpreadsheet, show: can.importStatements },
]

const ROLE_PILL: Record<Role, string> = {
  owner: 'bg-brand/20 text-brand',
  manager: 'bg-white/15 text-white',
  agent: 'bg-white/10 text-white/80',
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

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, setTheme } = useTheme()
  return (
    <div
      role="radiogroup"
      aria-label="Theme"
      className={cn('relative grid grid-cols-2 rounded-full bg-white/[0.06] p-1 ring-1 ring-white/10', className)}
    >
      <span
        aria-hidden
        className={cn(
          'absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full transition-transform duration-500 ease-[cubic-bezier(.2,.8,.2,1)]',
          theme === 'light'
            ? 'bg-[linear-gradient(135deg,#cc4a00,#bf4200)] shadow-[0_0_18px_-2px_rgba(255,90,0,.6)]'
            : 'translate-x-full bg-[linear-gradient(135deg,#3b1529,#1b1024)] shadow-[inset_0_0_0_1px_rgba(217,133,166,.55),0_0_16px_-4px_rgba(217,133,166,.45)]',
        )}
      />
      {(
        [
          ['light', 'Light', Sun],
          ['dark', 'Dark', Moon],
        ] as const
      ).map(([id, label, Icon]) => (
        <button
          key={id}
          role="radio"
          aria-checked={theme === id}
          onClick={() => setTheme(id)}
          className={cn(
            'relative z-10 inline-flex h-7 items-center justify-center gap-1.5 rounded-full text-[12px] font-medium transition-colors',
            theme === id ? (id === 'dark' ? 'text-[#f3cbdb]' : 'text-white') : 'text-white/55 hover:text-white',
          )}
        >
          <Icon className="size-3.5" /> {label}
        </button>
      ))}
    </div>
  )
}

function Sidebar({ onNavigate, onSearch }: { onNavigate?: () => void; onSearch: () => void }) {
  const me = useMe()
  const { scoped, now, db, signOut, resetDemo } = useAppData()
  const navigate = useNavigate()
  const badges: Record<string, number> = {
    '/pipeline': overdueFollowUps(scoped.leads, now).length,
    '/renewals': renewalsDue(scoped.policies, now, 30).length,
  }
  const team = scoped.teams.find((t) => t.id === me.team_id)

  return (
    <div className="flex min-h-full flex-col text-white/80 [&>*]:shrink-0">
      <div className="flex h-16 items-center px-5">
        <Logo light />
      </div>
      <button
        onClick={onSearch}
        className="mx-3 mb-3 flex h-10 items-center gap-2.5 rounded-full bg-white/[0.05] pl-3.5 pr-2 text-[13px] text-white/55 ring-1 ring-white/10 transition hover:bg-white/[0.08] hover:text-white/85 hover:ring-white/25"
      >
        <Search className="size-4 shrink-0" />
        <span className="min-w-0 flex-1 truncate text-left">Search or ask</span>
        <kbd className="rounded-full bg-white/10 px-2 py-0.5 font-sans text-[11px] text-white/70">⌘K</kbd>
      </button>
      <div className="mx-3 mb-3 rounded-2xl bg-white/[0.04] px-3 py-2.5 ring-1 ring-white/10">
        <p className="truncate text-[13px] font-semibold text-white">{db.agency.name}</p>
        <p className="truncate text-[11.5px] text-white/55">{team ? team.name : `${db.agency.city} · whole agency`}</p>
      </div>
      <nav className="flex-1 space-y-0.5 px-3 pb-3">
        {NAV.filter((n) => n.show(me.role)).map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.to === '/'}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'flex h-9 items-center gap-2.5 rounded-full px-3 text-[13.5px] font-medium transition-all duration-300',
                isActive ? 'btn-metal' : 'hover:bg-white/[0.07] hover:text-white',
              )
            }
          >
            {({ isActive }) => (
              <>
                <n.icon className={cn('size-[18px]', isActive ? '' : 'text-white/45')} strokeWidth={1.8} />
                <span className="flex-1">{n.label}</span>
                {badges[n.to] ? (
                  <span
                    className={cn(
                      'num rounded-md px-1.5 text-[11px] font-semibold',
                      isActive ? 'bg-black/15' : 'bg-white/12 text-white',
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
      <ThemeToggle className="mx-3 mb-2" />
      <div
        className="mx-3 mb-3 flex items-center justify-between gap-2 rounded-full px-3 py-1.5 text-[11.5px] text-white/60"
        title="Made-up people and numbers. Changes stay in this browser."
      >
        <span className="truncate">Demo data</span>
        <button
          className="inline-flex shrink-0 items-center gap-1 font-medium text-white/80 hover:text-white"
          onClick={() => {
            resetDemo()
            toast.success('Demo data restored')
          }}
        >
          <RotateCcw className="size-3" /> Reset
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
  const palette = useCommandPalette()

  // One listener moves the soft light inside whichever card the cursor is over.
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const el = (e.target as HTMLElement | null)?.closest?.('.glass') as HTMLElement | null
      if (!el) return
      const r = el.getBoundingClientRect()
      el.style.setProperty('--x', `${e.clientX - r.left}px`)
      el.style.setProperty('--y', `${e.clientY - r.top}px`)
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => window.removeEventListener('pointermove', onMove)
  }, [])

  const search = () => {
    setOpen(false)
    palette.setOpen(true)
  }

  return (
    <div className="min-h-screen lg:pl-[236px] xl:pl-[264px]">
      <aside className="scrollbar-thin fixed inset-y-0 left-0 hidden w-[236px] xl:w-[264px] overflow-y-auto overscroll-contain border-r border-white/[0.06] bg-side lg:block">
        <Sidebar onSearch={search} />
      </aside>

      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-white/[0.06] bg-side/90 px-4 backdrop-blur-xl lg:hidden">
        <button
          className="-ml-1 rounded-full p-1.5 text-white hover:bg-white/10"
          onClick={() => setOpen(true)}
          aria-label="Open menu"
        >
          <Menu className="size-5" />
        </button>
        <Logo light />
        <button className="rounded-full p-1.5 text-white hover:bg-white/10" onClick={search} aria-label="Search">
          <Search className="size-5" />
        </button>
      </header>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[280px] max-w-[85vw] overflow-y-auto bg-side shadow-pop">
            <button
              className="absolute right-3 top-4 rounded-full p-1.5 text-white hover:bg-white/10"
              onClick={() => setOpen(false)}
              aria-label="Close menu"
            >
              <X className="size-5" />
            </button>
            <Sidebar onNavigate={() => setOpen(false)} onSearch={search} />
          </aside>
        </div>
      )}

      <main className="stagger mx-auto max-w-[1400px] px-4 pb-24 pt-6 sm:px-6 lg:px-8 lg:pt-10 xl:px-10">
        <Suspense fallback={<div className="py-10 text-[13px] text-muted">Loading…</div>}>
          <Outlet />
        </Suspense>
      </main>
      <CommandPalette open={palette.open} onOpenChange={palette.setOpen} />
      <Copilot />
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
    <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="display metal-text text-[34px] sm:text-[44px]">{title}</h1>
        {description && <p className="mt-2 text-[13.5px] text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}
