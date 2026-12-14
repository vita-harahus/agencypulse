// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { cleanup, render, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '@/App'
import { AppDataProvider } from '@/store/AppData'
import { seedDb } from '@/lib/seed'

beforeAll(() => {
  // jsdom has no layout engine; charts only need these to exist.
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
})
afterEach(() => {
  cleanup()
  localStorage.clear()
})

const db = seedDb(new Date())

function renderAt(path: string, userId?: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppDataProvider initialDb={db} initialUserId={userId}>
        <App />
      </AppDataProvider>
    </MemoryRouter>,
  )
}

async function expectText(container: HTMLElement, text: RegExp) {
  await waitFor(() => expect(container.textContent).toMatch(text), { timeout: 4000 })
}

const lead = db.leads.find((l) => l.agent_id === 'u_jordan')!
const client = db.clients.find((c) => c.agent_id === 'u_jordan')!

describe('screens', () => {
  it('shows demo people on the sign-in page', async () => {
    const { container } = renderAt('/login')
    await expectText(container, /Rachel Kim/)
    expect(container.textContent).toMatch(/demo1234/)
  })

  const routes: [string, RegExp][] = [
    ['/', /Premium written this month/],
    ['/pipeline', /Pipeline/],
    [`/leads/${lead.id}`, /Lead brief/],
    ['/clients', /in force/],
    [`/clients/${client.id}`, /Policies/],
    ['/renewals', /Premium to keep/],
    ['/ask', /Ask the dashboard/],
  ]
  for (const [path, text] of routes) {
    for (const userId of ['u_owner', 'u_marco', 'u_jordan']) {
      it(`renders ${path} for ${userId}`, async () => {
        const { container } = renderAt(path, userId)
        await expectText(container, text)
      })
    }
  }

  it('shows the leaderboard to leads and "My month" to agents', async () => {
    const owner = renderAt('/', 'u_owner')
    await expectText(owner.container, /Team leaderboard/)
    cleanup()
    const agent = renderAt('/', 'u_jordan')
    await expectText(agent.container, /My month/)
    expect(agent.container.textContent).not.toMatch(/Team leaderboard/)
  })

  it('keeps commissions for the owner and team goals for leads', async () => {
    const owner = renderAt('/commissions', 'u_owner')
    await expectText(owner.container, /Commission statements/)
    cleanup()
    const lead = renderAt('/team', 'u_marco')
    await expectText(lead.container, /Personal lines/)
    expect(lead.container.textContent).not.toMatch(/Commercial lines team/)
    cleanup()
    const agent = renderAt('/commissions', 'u_jordan')
    await expectText(agent.container, /My month/)
  })
})
