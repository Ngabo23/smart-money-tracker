import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { TransactionType, AccountType } from '../types/enums';
import { authMiddleware } from '../middleware/auth';

const router = Router();
const prisma = new PrismaClient();

router.use(authMiddleware);

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function pctChange(current: number, previous: number): number | undefined {
  if (previous === 0) return current > 0 ? 100 : undefined;
  return Math.round(((current - previous) / Math.abs(previous)) * 1000) / 10;
}

// GET /api/reports/summary?month=11&year=2026
router.get('/summary', async (req: Request, res: Response) => {
  const now = new Date();
  const month = parseInt((req.query.month as string) || String(now.getMonth() + 1), 10);
  const year = parseInt((req.query.year as string) || String(now.getFullYear()), 10);

  const startDate = new Date(year, month - 1, 1);
  const endDate = new Date(year, month, 0, 23, 59, 59, 999);

  const prevMonthDate = new Date(year, month - 2, 1);
  const prevStartDate = new Date(prevMonthDate.getFullYear(), prevMonthDate.getMonth(), 1);
  const prevEndDate = new Date(prevMonthDate.getFullYear(), prevMonthDate.getMonth() + 1, 0, 23, 59, 59, 999);

  const [aggregates, prevAggregates, accounts] = await Promise.all([
    prisma.transaction.groupBy({
      by: ['type'],
      where: {
        userId: req.userId,
        date: { gte: startDate, lte: endDate },
        type: { in: [TransactionType.INCOME, TransactionType.EXPENSE] },
      },
      _sum: { amount: true },
      _count: { id: true },
    }),
    prisma.transaction.groupBy({
      by: ['type'],
      where: {
        userId: req.userId,
        date: { gte: prevStartDate, lte: prevEndDate },
        type: { in: [TransactionType.INCOME, TransactionType.EXPENSE] },
      },
      _sum: { amount: true },
    }),
    prisma.account.findMany({
      where: { userId: req.userId, isActive: true },
      select: { type: true, balance: true },
    }),
  ]);

  const income = aggregates.find((a) => a.type === TransactionType.INCOME);
  const expense = aggregates.find((a) => a.type === TransactionType.EXPENSE);

  const totalIncome = income?._sum.amount ?? 0;
  const totalExpense = expense?._sum.amount ?? 0;

  const prevIncome = prevAggregates.find((a) => a.type === TransactionType.INCOME)?._sum.amount ?? 0;
  const prevExpense = prevAggregates.find((a) => a.type === TransactionType.EXPENSE)?._sum.amount ?? 0;

  const netWorth = accounts.reduce((sum, account) => {
    const factor =
      account.type === AccountType.LOAN || account.type === AccountType.CREDIT_CARD ? -1 : 1;
    return sum + account.balance * factor;
  }, 0);

  const savingsRate =
    totalIncome > 0 ? Math.max(0, Math.round(((totalIncome - totalExpense) / totalIncome) * 1000) / 10) : 0;

  res.json({
    month,
    year,
    totalIncome,
    totalExpense,
    net: totalIncome - totalExpense,
    incomeCount: income?._count.id ?? 0,
    expenseCount: expense?._count.id ?? 0,
    netWorth,
    monthIncome: totalIncome,
    monthExpense: totalExpense,
    savingsRate,
    incomeChange: pctChange(totalIncome, prevIncome),
    expenseChange: pctChange(totalExpense, prevExpense),
  });
});

// GET /api/reports/cashflow?from=2026-11-01&to=2026-11-30 (also supports startDate & endDate)
router.get('/cashflow', async (req: Request, res: Response) => {
  const now = new Date();
  const rawFrom = (req.query.from || req.query.startDate) as string | undefined;
  const rawTo = (req.query.to || req.query.endDate) as string | undefined;

  const from = rawFrom ? new Date(rawFrom) : new Date(now.getFullYear(), now.getMonth(), 1);
  const to = rawTo
    ? new Date(`${rawTo.slice(0, 10)}T23:59:59.999Z`)
    : new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

  const transactions = await prisma.transaction.findMany({
    where: {
      userId: req.userId,
      date: { gte: from, lte: to },
      type: { in: [TransactionType.INCOME, TransactionType.EXPENSE] },
    },
    select: { date: true, amount: true, type: true },
    orderBy: { date: 'asc' },
  });

  const dailyMap = new Map<string, { income: number; expense: number; net: number }>();

  for (const tx of transactions) {
    const day = tx.date.toISOString().split('T')[0];
    const existing = dailyMap.get(day) ?? { income: 0, expense: 0, net: 0 };

    if (tx.type === TransactionType.INCOME) {
      existing.income += tx.amount;
      existing.net += tx.amount;
    } else {
      existing.expense += tx.amount;
      existing.net -= tx.amount;
    }

    dailyMap.set(day, existing);
  }

  let runningNet = 0;
  const cashflow = Array.from(dailyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, data]) => {
      runningNet += data.net;
      return { date, ...data, cumulativeNet: runningNet };
    });

  res.json({ cashflow, from: from.toISOString(), to: to.toISOString() });
});

// GET /api/reports/cashflow/monthly?months=6
router.get('/cashflow/monthly', async (req: Request, res: Response) => {
  const monthsCount = Math.min(24, Math.max(1, parseInt((req.query.months as string) || '6', 10)));
  const now = new Date();
  const startDate = new Date(now.getFullYear(), now.getMonth() - (monthsCount - 1), 1);
  const endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

  const transactions = await prisma.transaction.findMany({
    where: {
      userId: req.userId,
      date: { gte: startDate, lte: endDate },
      type: { in: [TransactionType.INCOME, TransactionType.EXPENSE] },
    },
    select: { date: true, amount: true, type: true },
  });

  const buckets = new Map<string, { month: string; income: number; expense: number; net: number }>();
  for (let i = monthsCount - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    buckets.set(key, {
      month: `${MONTH_SHORT[d.getMonth()]} ${d.getFullYear()}`,
      income: 0,
      expense: 0,
      net: 0,
    });
  }

  for (const tx of transactions) {
    const d = new Date(tx.date);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const bucket = buckets.get(key);
    if (!bucket) continue;
    if (tx.type === TransactionType.INCOME) {
      bucket.income += tx.amount;
      bucket.net += tx.amount;
    } else {
      bucket.expense += tx.amount;
      bucket.net -= tx.amount;
    }
  }

  res.json({ monthly: Array.from(buckets.values()) });
});

// GET /api/reports/monthly?year=2026
router.get('/monthly', async (req: Request, res: Response) => {
  const year = parseInt((req.query.year as string) || String(new Date().getFullYear()), 10);
  const startDate = new Date(year, 0, 1);
  const endDate = new Date(year, 11, 31, 23, 59, 59, 999);

  const transactions = await prisma.transaction.findMany({
    where: {
      userId: req.userId,
      date: { gte: startDate, lte: endDate },
      type: { in: [TransactionType.INCOME, TransactionType.EXPENSE] },
    },
    select: { date: true, amount: true, type: true },
  });

  const monthly = MONTH_SHORT.map((label, idx) => ({
    month: label,
    monthIndex: idx + 1,
    income: 0,
    expense: 0,
    net: 0,
  }));

  for (const tx of transactions) {
    const m = new Date(tx.date).getMonth();
    if (tx.type === TransactionType.INCOME) {
      monthly[m].income += tx.amount;
      monthly[m].net += tx.amount;
    } else {
      monthly[m].expense += tx.amount;
      monthly[m].net -= tx.amount;
    }
  }

  res.json({ monthly, year });
});

// GET /api/reports/categories?from=2026-11-01&to=2026-11-30&type=EXPENSE
router.get('/categories', async (req: Request, res: Response) => {
  const now = new Date();
  const rawFrom = (req.query.from || req.query.startDate) as string | undefined;
  const rawTo = (req.query.to || req.query.endDate) as string | undefined;

  const from = rawFrom ? new Date(rawFrom) : new Date(now.getFullYear(), now.getMonth(), 1);
  const to = rawTo
    ? new Date(`${rawTo.slice(0, 10)}T23:59:59.999Z`)
    : new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
  const type =
    (req.query.type as TransactionType) === TransactionType.INCOME
      ? TransactionType.INCOME
      : TransactionType.EXPENSE;

  const grouped = await prisma.transaction.groupBy({
    by: ['categoryId'],
    where: {
      userId: req.userId,
      date: { gte: from, lte: to },
      type,
    },
    _sum: { amount: true },
    _count: { id: true },
    orderBy: { _sum: { amount: 'desc' } },
  });

  const total = grouped.reduce((sum, g) => sum + (g._sum.amount ?? 0), 0);

  const categories = await Promise.all(
    grouped.map(async (g) => {
      const category = g.categoryId
        ? await prisma.category.findUnique({ where: { id: g.categoryId } })
        : null;
      const amount = g._sum.amount ?? 0;
      const resolved = category ?? { id: 'uncategorized', name: 'Uncategorized', color: '#94a3b8', icon: null };
      return {
        category: resolved,
        categoryId: resolved.id,
        categoryName: resolved.name,
        color: resolved.color,
        amount,
        total: amount,
        count: g._count.id,
        percentage: total > 0 ? Math.round((amount / total) * 1000) / 10 : 0,
      };
    })
  );

  res.json({ categories, total, from: from.toISOString(), to: to.toISOString(), type });
});

// GET /api/reports/networth
router.get('/networth', async (req: Request, res: Response) => {
  const accounts = await prisma.account.findMany({
    where: { userId: req.userId, isActive: true },
    select: { id: true, name: true, type: true, balance: true, currency: true, color: true },
  });

  const byType: Record<string, { accounts: typeof accounts; subtotal: number }> = {};

  for (const account of accounts) {
    if (!byType[account.type]) {
      byType[account.type] = { accounts: [], subtotal: 0 };
    }
    byType[account.type].accounts.push(account);
    const factor =
      account.type === AccountType.LOAN || account.type === AccountType.CREDIT_CARD ? -1 : 1;
    byType[account.type].subtotal += account.balance * factor;
  }

  const entries = Object.entries(byType).map(([accountType, group]) => ({
    accountType,
    total: group.subtotal,
    accounts: group.accounts.map((a) => ({ id: a.id, name: a.name, balance: a.balance, currency: a.currency })),
  }));

  const netWorth = entries.reduce((sum, group) => sum + group.total, 0);

  res.json({ byType, entries, netWorth, accountCount: accounts.length });
});

export default router;
