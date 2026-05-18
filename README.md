# AtomQuest Hackathon 1.0 — Goal Setting & Tracking Portal

Full-stack goal setting and tracking portal. Next.js + SQLite, zero external dependencies.

## Quick Start

```bash
npm install
npm run dev
# Open http://localhost:3000
```

Demo data seeds automatically on first load. No DB setup needed.

## Demo Accounts

| Role | Email | Password |
|---|---|---|
| Employee (Priya Nair) | priya@atomquest.in | emp123 |
| Employee (Arjun Sharma) | arjun@atomquest.in | emp123 |
| Employee (Divya Menon) | divya@atomquest.in | emp123 |
| Employee (Karthik Raj) | karthik@atomquest.in | emp123 |
| Manager (Rajan Kumar) | manager1@atomquest.in | manager123 |
| Manager (Meena Pillai) | manager2@atomquest.in | manager123 |
| Admin (Sita Raman) | admin@atomquest.in | admin123 |

## Features

- 3 role-based portals (Employee / Manager / Admin)
- Goal lifecycle: Draft → Submitted → Approved → Locked
- Validations: max 8 goals, min 10% weightage, total must = 100%
- 4 UoM scoring engines: Min, Max, Timeline, Zero
- Quarterly check-ins with auto-computed scores
- Manager approval queue with inline target/weightage editing
- Admin KPI push to multiple employees
- Real-time completion dashboard
- CSV export (planned vs actual)
- Full audit trail for post-lock changes

## Tech Stack

- **Frontend/Backend**: Next.js 15 (App Router + API Routes)
- **Database**: SQLite via @libsql/client
- **Auth**: Cookie-based session
- **Styling**: Vanilla CSS
- **Hosting**: Vercel (free tier)

## Scoring Formulas

| UoM | Formula |
|---|---|
| Min (higher is better) | min(actual / target, 1) |
| Max (lower is better) | min(target / actual, 1) |
| Timeline | completion_date ≤ target_date ? 1 : 0 |
| Zero | actual === 0 ? 1 : 0 |

## Reset Demo Data

Delete `atomquest.db` and reload the login page.

## Deploy to Vercel

```bash
npm i -g vercel && vercel --prod
```
