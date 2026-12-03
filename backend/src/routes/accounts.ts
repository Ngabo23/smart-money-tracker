import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { PrismaClient } from '@prisma/client';
import { AccountType } from '../types/enums';
import { authMiddleware } from '../middleware/auth';
import { validate } from '../middleware/validate';

const router = Router();
const prisma = new PrismaClient();

router.use(authMiddleware);

const createAccountSchema = z.object({
  name: z.string().min(1, 'Account name is required'),
  type: z.nativeEnum(AccountType),
  currency: z.string().default('USD'),
  balance: z.number().default(0),
  color: z.string().default('#6366f1'),
});

const updateAccountSchema = z.object({
  name: z.string().min(1).optional(),
  type: z.nativeEnum(AccountType).optional(),
  currency: z.string().optional(),
  balance: z.number().optional(),
  color: z.string().optional(),
  isActive: z.boolean().optional(),
});

// GET /api/accounts
router.get('/', async (req: Request, res: Response) => {
  const accounts = await prisma.account.findMany({
    where: { userId: req.userId, isActive: true },
    orderBy: { createdAt: 'asc' },
    include: {
      _count: {
        select: { transactions: true },
      },
    },
  });

  const totalBalance = accounts.reduce((sum, a) => sum + a.balance, 0);

  res.json({ accounts, totalBalance });
});

// POST /api/accounts
router.post('/', validate(createAccountSchema), async (req: Request, res: Response) => {
  const data = req.body as z.infer<typeof createAccountSchema>;

  const account = await prisma.account.create({
    data: {
      ...data,
      userId: req.userId,
    },
  });

  res.status(201).json({ account });
});

// GET /api/accounts/:id
router.get('/:id', async (req: Request, res: Response) => {
  const account = await prisma.account.findFirst({
    where: { id: req.params.id, userId: req.userId },
    include: {
      transactions: {
        orderBy: { date: 'desc' },
        take: 20,
        include: { category: true },
      },
    },
  });

  if (!account) {
    res.status(404).json({ error: 'Account not found' });
    return;
  }

  res.json({ account });
});

// PUT /api/accounts/:id
router.put('/:id', validate(updateAccountSchema), async (req: Request, res: Response) => {
  const existing = await prisma.account.findFirst({
    where: { id: req.params.id, userId: req.userId },
  });

  if (!existing) {
    res.status(404).json({ error: 'Account not found' });
    return;
  }

  const data = req.body as z.infer<typeof updateAccountSchema>;
  const account = await prisma.account.update({
    where: { id: req.params.id },
    data,
  });

  res.json({ account });
});

// DELETE /api/accounts/:id  (soft delete)
router.delete('/:id', async (req: Request, res: Response) => {
  const existing = await prisma.account.findFirst({
    where: { id: req.params.id, userId: req.userId },
  });

  if (!existing) {
    res.status(404).json({ error: 'Account not found' });
    return;
  }

  const account = await prisma.account.update({
    where: { id: req.params.id },
    data: { isActive: false },
  });

  res.json({ account, message: 'Account deactivated successfully' });
});

export default router;
