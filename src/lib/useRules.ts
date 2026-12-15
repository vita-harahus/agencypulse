import { useCallback, useState } from 'react'
import { DEFAULT_RULES, type Rule } from './automations'

const RULES_KEY = 'agencypulse:automations:v1'
const LOG_KEY = 'agencypulse:automations-log:v1'

export interface RunEntry {
  at: string
  rule: string
  action: Rule['action']
  count: number
  value: number
}

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (raw) return JSON.parse(raw) as T
  } catch {
    // Broken saved data: fall back to the defaults.
  }
  return fallback
}

/** Automation rules and their run history, saved in the browser like the rest of the demo. */
export function useRules() {
  const [rules, setRulesState] = useState<Rule[]>(() => load(RULES_KEY, DEFAULT_RULES))
  const [log, setLogState] = useState<RunEntry[]>(() => load(LOG_KEY, []))

  const setRules = useCallback((next: (r: Rule[]) => Rule[]) => {
    setRulesState((prev) => {
      const v = next(prev)
      localStorage.setItem(RULES_KEY, JSON.stringify(v))
      return v
    })
  }, [])
  const addLog = useCallback((entries: RunEntry[]) => {
    setLogState((prev) => {
      const v = [...entries, ...prev].slice(0, 30)
      localStorage.setItem(LOG_KEY, JSON.stringify(v))
      return v
    })
  }, [])
  const reset = useCallback(() => {
    localStorage.removeItem(RULES_KEY)
    localStorage.removeItem(LOG_KEY)
    setRulesState(DEFAULT_RULES)
    setLogState([])
  }, [])

  return { rules, setRules, log, addLog, reset }
}
