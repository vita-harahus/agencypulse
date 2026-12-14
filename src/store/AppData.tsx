import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { format } from 'date-fns'
import { seedDb, DEMO_PASSWORD } from '@/lib/seed'
import { scopeDb } from '@/lib/scope'
import type { Db, Goal, Lead, LeadNote, Policy, Stage, Statement, User } from '@/lib/types'
import { uid } from '@/lib/utils'
import * as ops from './ops'

const DB_KEY = 'agencypulse:db:v1'
const USER_KEY = 'agencypulse:user'

function loadDb(): Db {
  try {
    const raw = localStorage.getItem(DB_KEY)
    if (raw) return JSON.parse(raw) as Db
  } catch {
    // Broken or old saved data: start from a fresh demo agency.
  }
  return seedDb()
}

interface AppData {
  /** Everything in the agency; use `scoped` in screens so each role sees only its own book. */
  db: Db
  scoped: Db
  user: User | null
  now: Date
  signIn: (email: string, password: string) => string | null
  signOut: () => void
  moveLead: (id: string, stage: Stage, lostReason?: string) => void
  addNote: (id: string, text: string, kind?: LeadNote['kind']) => void
  updateLead: (id: string, patch: Partial<Lead>) => void
  winLead: (id: string, carrierId: string, premium: number) => Policy
  setGoal: (goal: Goal) => void
  saveStatement: (s: Omit<Statement, 'id' | 'imported_at' | 'imported_by'>) => void
  resetDemo: () => void
}

const Ctx = createContext<AppData | null>(null)

export function AppDataProvider({
  children,
  initialDb,
  initialUserId,
}: {
  children: ReactNode
  initialDb?: Db
  initialUserId?: string
}) {
  const [db, setDb] = useState<Db>(() => initialDb ?? loadDb())
  const [userId, setUserId] = useState<string | null>(() => initialUserId ?? localStorage.getItem(USER_KEY))
  const [now] = useState(() => new Date())

  const commit = useCallback((next: (d: Db) => Db) => {
    setDb((prev) => {
      const d = next(prev)
      localStorage.setItem(DB_KEY, JSON.stringify(d))
      return d
    })
  }, [])

  const user = db.users.find((u) => u.id === userId) ?? null
  const scoped = useMemo(() => (user ? scopeDb(db, user) : db), [db, user])

  const value = useMemo<AppData>(() => {
    const actor = () => {
      if (!user) throw new Error('Not signed in')
      return user
    }
    return {
      db,
      scoped,
      user,
      now,
      signIn: (email, password) => {
        const u = db.users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase())
        if (!u || password !== DEMO_PASSWORD) return 'Email or password is wrong.'
        localStorage.setItem(USER_KEY, u.id)
        setUserId(u.id)
        return null
      },
      signOut: () => {
        localStorage.removeItem(USER_KEY)
        setUserId(null)
      },
      moveLead: (id, stage, lostReason) => commit((d) => ops.moveLead(d, actor(), id, stage, lostReason)),
      addNote: (id, text, kind = 'note') => commit((d) => ops.addNote(d, actor(), id, text, kind)),
      updateLead: (id, patch) => commit((d) => ops.updateLead(d, actor(), id, patch)),
      winLead: (id, carrierId, premium) => {
        let created: Policy | null = null
        commit((d) => {
          const res = ops.winLead(d, actor(), id, carrierId, premium, now)
          created = res.policy
          return res.db
        })
        return created as unknown as Policy
      },
      setGoal: (goal) => commit((d) => ops.setGoal(d, actor(), goal)),
      saveStatement: (s) =>
        commit((d) => ({
          ...d,
          statements: [
            { ...s, id: uid('st'), imported_at: new Date().toISOString(), imported_by: actor().id },
            ...d.statements,
          ],
        })),
      resetDemo: () => {
        const fresh = seedDb()
        localStorage.setItem(DB_KEY, JSON.stringify(fresh))
        setDb(fresh)
      },
    }
  }, [db, scoped, user, now, commit])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAppData() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useAppData must be used inside AppDataProvider')
  return v
}

export function useMe() {
  const { user } = useAppData()
  if (!user) throw new Error('Not signed in')
  return user
}

export const monthKey = (d: Date) => format(d, 'yyyy-MM-01')
