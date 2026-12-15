import { lazy, Suspense, type ReactNode } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { useAppData } from '@/store/AppData'
import { can } from '@/lib/scope'
import type { Role } from '@/lib/types'
import { AppShell } from '@/components/layout/AppShell'
import Login from '@/pages/Login'

// Screens with charts or the spreadsheet reader load on first visit.
const Dashboard = lazy(() => import('@/pages/Dashboard'))
const Pipeline = lazy(() => import('@/pages/Pipeline'))
const LeadDetail = lazy(() => import('@/pages/LeadDetail'))
const Clients = lazy(() => import('@/pages/Clients'))
const ClientDetail = lazy(() => import('@/pages/ClientDetail'))
const Renewals = lazy(() => import('@/pages/Renewals'))
const Team = lazy(() => import('@/pages/Team'))
const Commissions = lazy(() => import('@/pages/Commissions'))
const Ask = lazy(() => import('@/pages/Ask'))
const Forecast = lazy(() => import('@/pages/Forecast'))
const Automations = lazy(() => import('@/pages/Automations'))

function Guard({ allow, children }: { allow?: (r: Role) => boolean; children: ReactNode }) {
  const { user } = useAppData()
  if (!user) return <Navigate to="/login" replace />
  if (allow && !allow(user.role)) return <Navigate to="/" replace />
  return <>{children}</>
}

export default function App() {
  return (
    <Suspense fallback={<div className="p-8 text-[13px] text-muted">Loading…</div>}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route
          element={
            <Guard>
              <AppShell />
            </Guard>
          }
        >
          <Route path="/" element={<Dashboard />} />
          <Route path="/pipeline" element={<Pipeline />} />
          <Route path="/leads/:id" element={<LeadDetail />} />
          <Route path="/clients" element={<Clients />} />
          <Route path="/clients/:id" element={<ClientDetail />} />
          <Route path="/renewals" element={<Renewals />} />
          <Route path="/ask" element={<Ask />} />
          <Route path="/forecast" element={<Forecast />} />
          <Route path="/automations" element={<Automations />} />
          <Route
            path="/team"
            element={
              <Guard allow={can.seeTeam}>
                <Team />
              </Guard>
            }
          />
          <Route
            path="/commissions"
            element={
              <Guard allow={can.importStatements}>
                <Commissions />
              </Guard>
            }
          />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}
