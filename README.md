# AgencyPulse

A sales CRM and live dashboard for an independent insurance agency: lead pipeline, clients and policies, renewals at
risk, team goals, carrier commission checks, and a dashboard you can ask questions in plain English.

![AgencyPulse dashboard for the agency owner, dark theme](docs/screenshots/dashboard-owner.png)

Two themes, switched in the sidebar: black with silver, and white with orange.

## Try it

**Live demo: [vita-harahus.github.io/agencypulse](https://vita-harahus.github.io/agencypulse/)**. Pick a demo person on
the sign-in page, no sign-up needed. The agency, its people and numbers are made up, and changes stay in your browser.

Or run it locally:

```bash
npm install
npm run dev
```

Then open `http://localhost:5173`. Every demo account uses the password `demo1234`.

## The problem

A typical agency with 5 to 15 people sells through several carriers. Leads sit in one tool, policies in each carrier's
portal, goals in a spreadsheet, and commission statements arrive as PDFs and CSVs that nobody has time to check. The
owner finds out the month went badly when it is already over, renewals slip away unnoticed, and carriers quietly pay
old commission rates.

## What it does

- **Dashboard:** Premium this month against goal and pace, weighted pipeline, win rate, renewals, leaderboard
- **Pipeline:** Drag-and-drop board and list, quick views for overdue and untouched leads
- **Lead page:** A short brief with the risk and next best step, activity log, win and loss with reasons
- **Clients:** Every client with their lines, premium in force and next renewal, plus cross-sell ideas
- **Renewals:** Policies renewing in 30, 60 or 90 days with a churn risk score, and lapsed clients to win back
- **Team & goals:** Monthly premium and policy goals per agent, progress, win rate and pipeline
- **Commissions:** Upload a carrier statement in any column layout; it finds underpaid, unpaid and foreign lines
- **Ask the dashboard:** Plain questions answered from live numbers, never beyond what the person may see
- **Copilot:** A panel on every page that reads the live numbers and suggests the next few things worth doing
- **Command palette:** Cmd+K (Ctrl+K) to jump to any page, lead or client, or to ask a question
- **Forecast:** Twelve months of premium split into renewals kept, pipeline closing and new business, with levers for retention, close rate and sales pace, plus a renewal heatmap by line and month
- **Automations:** "When this happens, do that" rules (renewal outreach, quiet leads, late follow-ups, big leads, cross-sell) that show what they would touch before you switch them on, with a run history

## Roles

- **Owner** sees the whole agency and can do everything, including commission statements.
- **Team lead** sees their own team, reassigns its leads and sets its goals.
- **Agent** sees only their own leads, clients and goal, and works their pipeline.

Access is checked in one place (`src/lib/scope.ts`) and again on every change (`src/store/ops.ts`), the same way a
database policy would enforce it in production.

## How it is built

- React 19, TypeScript, Vite, Tailwind CSS v4, Radix UI, Recharts, date-fns
- Demo data: a seeded generator (`src/lib/seed.ts`) builds 13 months of realistic business with seasonality, bundles,
  lapses and lost deals, so every visit shows the same agency
- The lead brief, statement column matching and "Ask the dashboard" run on rules in the browser for the demo. In
  production the same functions call an AI model through a small server, with the user's scope applied before any data
  reaches it
- Works at any width from a phone to a wide monitor, with no sideways scrolling

## Checks

```bash
npm run lint
npm run format:check
npm run typecheck
npm test
```

The tests cover the access rules for each role, the metrics, statement parsing and reconciliation, the dashboard
answers, every screen for each role, and a guard against layouts that scroll sideways.
