import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn, initials } from '@/lib/utils'

const AVATAR_COLORS = [
  'bg-[linear-gradient(135deg,#f4f4f6,#9a9aa3)] text-[#0a0a0b]',
  'bg-[linear-gradient(135deg,#3a3a42,#16161a)] text-[#f4f4f6] ring-1 ring-white/15',
  'bg-[linear-gradient(135deg,#ffb37f,#ff5a00)] text-white',
  'bg-[linear-gradient(135deg,#d6d6dc,#6b6b74)] text-[#0a0a0b]',
  'bg-[linear-gradient(135deg,#26262c,#0a0a0b)] text-[#ffb37f] ring-1 ring-white/10',
]

export function Avatar({ name, size = 28, className }: { name: string; size?: number; className?: string }) {
  const color = AVATAR_COLORS[[...name].reduce((s, c) => s + c.charCodeAt(0), 0) % AVATAR_COLORS.length]
  return (
    <span
      className={cn('inline-flex shrink-0 items-center justify-center rounded-full font-semibold', color, className)}
      style={{ width: size, height: size, fontSize: size * 0.38 }}
      title={name}
    >
      {initials(name)}
    </span>
  )
}

export function Badge({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium', className)}>
      {children}
    </span>
  )
}

export function EmptyState({
  icon: Icon,
  title,
  text,
  action,
}: {
  icon: LucideIcon
  title: string
  text?: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="mb-3 flex size-11 items-center justify-center rounded-xl bg-line-2 text-muted ring-1 ring-line">
        <Icon className="size-5" />
      </div>
      <p className="font-medium">{title}</p>
      {text && <p className="mt-1 max-w-sm text-[13px] text-muted">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="rounded border border-line bg-canvas px-1.5 py-0.5 font-mono text-[11px] text-muted">
      {children}
    </kbd>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-md bg-line-2', className)} />
}
