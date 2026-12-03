# Smart Money Tracker

A single-user, cross-platform personal financial management system that enables one registered individual to connect multiple financial accounts, automatically collect financial transactions through authorized APIs, supported SMS mechanisms, and CSV/PDF statement imports, and monitor all income, expenses, transfers, savings, budgets, and account balances through one centralized dashboard.

## Tech Stack

- **Frontend:** React 18, TypeScript, Tailwind CSS, Recharts, Zustand, React Router, React Hook Form + Zod
- **Backend:** Node.js, Express, TypeScript, Prisma ORM, Zod, Multer, `csv-parse`, `pdf-parse`, `node-cron`
- **Database:** SQLite (local zero-config default via Prisma; PostgreSQL supported via `schema.prisma`)

## Features

- **Centralized Dashboard:** Net worth, monthly income vs. expenses, savings rate, 6-month trend bar chart, spending by category donut chart, account balances, and recent activity.
- **Multi-Account Management:** Checking, Savings, Credit Card, Investment, Loan, and Cash accounts with multi-currency labels and color coding.
- **Transaction Tracking:** Manual entry, editing, search, date/type/account/category filters, bulk deletion, and automatic account balance updates.
- **Automated Data Collection:**
  - **Authorized Bank APIs:** Connect accounts via Plaid / Open Banking / Finicity providers with configurable scheduled auto-sync (`node-cron`) and manual on-demand sync with deduplication.
  - **SMS Alert Parser:** Paste bank SMS alerts in bulk, auto-extract amount, debit/credit type, merchant, date, and confidence score, review/edit, and confirm import.
  - **Statement Imports:** Upload CSV statements (with column mapping & preview) and text-based PDF bank statements, plus full import history logs.
- **Budgets & Analytics:** Monthly category spending limits with progress status (`healthy`, `warning`, `exceeded`), daily cash flow, category breakdown, and net worth reports.

## Project Structure

```
smart-money-tracker/
├── backend/
│   ├── src/
│   │   ├── middleware/     # JWT auth guard & Zod request validation
│   │   ├── parsers/        # CSV, PDF, and SMS parsers
│   │   ├── prisma/         # Prisma schema
│   │   ├── routes/         # auth, accounts, transactions, categories, budgets, reports, imports, connections
│   │   ├── services/       # JWT token service & bank API sync service
│   │   └── index.ts
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── api/            # Axios client & typed API modules
│   │   ├── components/     # Layout, cards, modals, forms
│   │   ├── hooks/          # Custom store hooks
│   │   ├── pages/          # Dashboard, Accounts, Transactions, Reports, Budgets, Import, Settings, Login
│   │   ├── store/          # Zustand stores
│   │   └── types/          # Shared TypeScript interfaces
│   └── package.json
└── docker-compose.yml
```

## Getting Started

### 1. Configure & Run Backend
```bash
cd backend
cp .env.example .env
npm install
npm run db:generate
npm run db:push
npm run dev
```
The SQLite database file (`backend/src/prisma/dev.db`) is created automatically by `npm run db:push`, and the API server starts on `http://localhost:3001`.

### 2. Run Frontend
```bash
cd frontend
npm install
npm run dev
```
The web app starts on `http://localhost:5173` (with `/api` proxied to `http://localhost:3001`).
