import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { PrismaClient } from '@prisma/client';
import { TransactionType } from '../types/enums';
import { authMiddleware } from '../middleware/auth';
import { validate } from '../middleware/validate';

const router = Router();
const prisma = new PrismaClient();

router.use(authMiddleware);

const createBudgetSchema = z.object({
  categoryId: z.string().min(1, 'Category ID is required'),
  month: z.number().int().min(1).max(12),
  year: z.number().int().min(2000).max(2100),
  limitAmount: z.number().positive('Limit amount must be positive'),
});

const updateBudgetSchema = z.object({
  limitAmount: z.number().positive().optional(),
  spentAmount: z.number().min(0).optional(),
});

// GET /api/budgets/status
router.get('/status', async (req: Request, res: Response) => {
  const now = new Date();
  const month = parseInt((req.query.month as string) || String(now.getMonth() + 1), 10);
  const year = parseInt((req.query.year as string) || String(now.getFullYear()), 10);

  const budgets = await prisma.budget.findMany({
    where: { userId: req.userId, month, year },
    include: { category: true },
  });

  const startDate = new Date(year, month - 1, 1);
  const endDate = new Date(year, month, 0, 23, 59, 59);

  const budgetsWithStatus = await Promise.all(
    budgets.map(async (budget) => {
      const spent = await prisma.transaction.aggregate({
        where: {
          userId: req.userId,
          categoryId: budget.categoryId,
          type: TransactionType.EXPENSE,
          date: { gte: startDate, lte: endDate },
        },
        _sum: { amount: true },
      });

      const spentAmount = spent._sum.amount ?? 0;
      const remaining = budget.limitAmount - spentAmount;
      const percentage = budget.limitAmount > 0 ? (spentAmount / budget.limitAmount) * 100 : 0;

      return {
        ...budget,
        spentAmount,
        remaining,
        percentage: Math.round(percentage * 10) / 10,
        status:
          percentage >= 100 ? 'exceeded' : percentage >= 80 ? 'warning' : 'healthy',
      };
    })
  );

  res.json({ budgets: budgetsWithStatus, month, year });
});

// GET /api/budgets
router.get('/', async (req: Request, res: Response) => {
  const now = new Date();
  const month = parseInt((req.query.month as string) || String(now.getMonth() + 1), 10);
  const year = parseInt((req.query.year as string) || String(now.getFullYear()), 10);

  const budgets = await prisma.budget.findMany({
    where: { userId: req.userId, month, year },
    include: { category: true },
    orderBy: { createdAt: 'asc' },
  });

  res.json({ budgets, month, year });
});

// POST /api/budgets
router.post('/', validate(createBudgetSchema), async (req: Request, res: Response) => {
  const data = req.body as z.infer<typeof createBudgetSchema>;

  // Verify category belongs to user
  const category = await prisma.category.findFirst({
    where: { id: data.categoryId, userId: req.userId },
  });
  if (!category) {
    res.status(404).json({ error: 'Category not found' });
    return;
  }

  const budget = await prisma.budget.create({
    data: { ...data, userId: req.userId },
    include: { category: true },
  });

  res.status(201).json({ budget });
});

// PUT /api/budgets/:id
router.put('/:id', validate(updateBudgetSchema), async (req: Request, res: Response) => {
  const existing = await prisma.budget.findFirst({
    where: { id: req.params.id, userId: req.userId },
  });
  if (!existing) {
    res.status(404).json({ error: 'Budget not found' });
    return;
  }
  const data = req.body as z.infer<typeof updateBudgetSchema>;
  const budget = await prisma.budget.update({
    where: { id: req.params.id },
    data,
    include: { category: true },
  });
  res.json({ budget });
});

// DELETE /api/budgets/:id
router.delete('/:id', async (req: Request, res: Response) => {
  const existing = await prisma.budget.findFirst({
    where: { id: req.params.id, userId: req.userId },
  });
  if (!existing) {
    res.status(404).json({ error: 'Budget not found' });
    return;
  }
  await prisma.budget.delete({ where: { id: req.params.id } });
  res.json({ message: 'Budget deleted successfully' });
});

export default router;
