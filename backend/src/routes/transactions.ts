import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { PrismaClient, Prisma } from '@prisma/client';
import { authMiddleware } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { TransactionType, parseTags, serializeTags } from '../types/enums';

const router = Router();
const prisma = new PrismaClient();

router.use(authMiddleware);

const createTransactionSchema = z.object({
  accountId: z.string().min(1, 'Account ID is required'),
  date: z.string().transform((v) => new Date(v)),
  amount: z.number().positive('Amount must be positive'),
  type: z.nativeEnum(TransactionType),
  categoryId: z.string().nullable().optional(),
  description: z.string().min(1, 'Description is required'),
  merchant: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  tags: z.array(z.string()).default([]),
  importSource: z.string().optional(),
});

const updateTransactionSchema = z.object({
  date: z
    .string()
    .transform((v) => new Date(v))
    .optional(),
  amount: z.number().positive().optional(),
  type: z.nativeEnum(TransactionType).optional(),
  categoryId: z.string().nullable().optional(),
  description: z.string().min(1).optional(),
  merchant: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  tags: z.array(z.string()).optional(),
});

function applyBalanceDelta(type: string, amount: number): number {
  if (type === TransactionType.INCOME) return amount;
  if (type === TransactionType.EXPENSE) return -amount;
  return 0;
}

function formatTransaction<T extends { tags: string }>(tx: T) {
  return { ...tx, tags: parseTags(tx.tags) };
}

// GET /api/transactions
router.get('/', async (req: Request, res: Response) => {
  const {
    accountId,
    categoryId,
    type,
    from,
    to,
    startDate,
    endDate,
    search,
    page = '1',
    limit = '20',
  } = req.query as Record<string, string>;

  const pageNum = Math.max(1, parseInt(page, 10));
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10)));
  const skip = (pageNum - 1) * limitNum;

  const where: Prisma.TransactionWhereInput = {
    userId: req.userId,
  };

  if (accountId) where.accountId = accountId;
  if (categoryId) where.categoryId = categoryId;
  if (type && Object.values(TransactionType).includes(type as TransactionType)) {
    where.type = type as TransactionType;
  }

  const fromDate = from || startDate;
  const toDate = to || endDate;
  if (fromDate || toDate) {
    where.date = {};
    if (fromDate) where.date.gte = new Date(fromDate);
    if (toDate) where.date.lte = new Date(`${toDate.slice(0, 10)}T23:59:59.999Z`);
  }

  if (search) {
    where.OR = [
      { description: { contains: search } },
      { merchant: { contains: search } },
    ];
  }

  const [rawTransactions, total] = await Promise.all([
    prisma.transaction.findMany({
      where,
      include: { category: true, account: { select: { id: true, name: true, currency: true } } },
      orderBy: { date: 'desc' },
      skip,
      take: limitNum,
    }),
    prisma.transaction.count({ where }),
  ]);

  const aggregates = await prisma.transaction.groupBy({
    by: ['type'],
    where,
    _sum: { amount: true },
  });

  const totalIncome =
    aggregates.find((a) => a.type === TransactionType.INCOME)?._sum.amount ?? 0;
  const totalExpense =
    aggregates.find((a) => a.type === TransactionType.EXPENSE)?._sum.amount ?? 0;

  res.json({
    transactions: rawTransactions.map(formatTransaction),
    total,
    totalIncome,
    totalExpense,
    page: pageNum,
    limit: limitNum,
    totalPages: Math.ceil(total / limitNum),
  });
});

// POST /api/transactions
router.post('/', validate(createTransactionSchema), async (req: Request, res: Response) => {
  const data = req.body as z.infer<typeof createTransactionSchema>;

  const account = await prisma.account.findFirst({
    where: { id: data.accountId, userId: req.userId, isActive: true },
  });
  if (!account) {
    res.status(404).json({ error: 'Account not found' });
    return;
  }

  const delta = applyBalanceDelta(data.type, data.amount);

  const [transaction] = await prisma.$transaction([
    prisma.transaction.create({
      data: {
        accountId: data.accountId,
        date: data.date,
        amount: data.amount,
        type: data.type,
        categoryId: data.categoryId || null,
        description: data.description,
        merchant: data.merchant || null,
        notes: data.notes || null,
        tags: serializeTags(data.tags),
        importSource: data.importSource ?? 'MANUAL',
        userId: req.userId,
      },
      include: {
        category: true,
        account: { select: { id: true, name: true, currency: true } },
      },
    }),
    prisma.account.update({
      where: { id: data.accountId },
      data: { balance: { increment: delta } },
    }),
  ]);

  res.status(201).json({ transaction: formatTransaction(transaction) });
});

// PUT /api/transactions/:id
router.put('/:id', validate(updateTransactionSchema), async (req: Request, res: Response) => {
  const existing = await prisma.transaction.findFirst({
    where: { id: req.params.id, userId: req.userId },
  });

  if (!existing) {
    res.status(404).json({ error: 'Transaction not found' });
    return;
  }

  const data = req.body as z.infer<typeof updateTransactionSchema>;

  const newAmount = data.amount ?? existing.amount;
  const newType = data.type ?? existing.type;

  const oldDelta = applyBalanceDelta(existing.type, existing.amount);
  const newDelta = applyBalanceDelta(newType, newAmount);
  const balanceAdjustment = newDelta - oldDelta;

  const updateData: Prisma.TransactionUncheckedUpdateInput = {
    ...(data.date !== undefined ? { date: data.date } : {}),
    ...(data.amount !== undefined ? { amount: data.amount } : {}),
    ...(data.type !== undefined ? { type: data.type } : {}),
    ...(data.categoryId !== undefined ? { categoryId: data.categoryId } : {}),
    ...(data.description !== undefined ? { description: data.description } : {}),
    ...(data.merchant !== undefined ? { merchant: data.merchant } : {}),
    ...(data.notes !== undefined ? { notes: data.notes } : {}),
    ...(data.tags !== undefined ? { tags: serializeTags(data.tags) } : {}),
  };

  const [transaction] = await prisma.$transaction([
    prisma.transaction.update({
      where: { id: req.params.id },
      data: updateData,
      include: {
        category: true,
        account: { select: { id: true, name: true, currency: true } },
      },
    }),
    prisma.account.update({
      where: { id: existing.accountId },
      data: { balance: { increment: balanceAdjustment } },
    }),
  ]);

  res.json({ transaction: formatTransaction(transaction) });
});

// DELETE /api/transactions/:id
router.delete('/:id', async (req: Request, res: Response) => {
  const existing = await prisma.transaction.findFirst({
    where: { id: req.params.id, userId: req.userId },
  });

  if (!existing) {
    res.status(404).json({ error: 'Transaction not found' });
    return;
  }

  const reverseDelta = -applyBalanceDelta(existing.type, existing.amount);

  await prisma.$transaction([
    prisma.transaction.delete({ where: { id: req.params.id } }),
    prisma.account.update({
      where: { id: existing.accountId },
      data: { balance: { increment: reverseDelta } },
    }),
  ]);

  res.json({ message: 'Transaction deleted successfully' });
});

export default router;
