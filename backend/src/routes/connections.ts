import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { PrismaClient } from '@prisma/client';
import { authMiddleware } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { syncBankConnection } from '../services/syncService';

const router = Router();
const prisma = new PrismaClient();

router.use(authMiddleware);

const createConnectionSchema = z.object({
  accountId: z.string().min(1, 'Account ID is required'),
  provider: z.enum(['PLAID', 'OPEN_BANKING', 'FINICITY']),
  institutionName: z.string().min(1, 'Institution name is required'),
  autoSyncEnabled: z.boolean().default(true),
  syncIntervalHours: z.number().int().min(1).max(168).default(6),
});

const updateConnectionSchema = z.object({
  consentStatus: z.enum(['AUTHORIZED', 'REVOKED']).optional(),
  autoSyncEnabled: z.boolean().optional(),
  syncIntervalHours: z.number().int().min(1).max(168).optional(),
});

// GET /api/connections
router.get('/', async (req: Request, res: Response) => {
  const connections = await prisma.bankConnection.findMany({
    where: { userId: req.userId },
    include: { account: { select: { id: true, name: true, currency: true, type: true } } },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ connections });
});

// POST /api/connections
router.post('/', validate(createConnectionSchema), async (req: Request, res: Response) => {
  const data = req.body as z.infer<typeof createConnectionSchema>;

  const account = await prisma.account.findFirst({
    where: { id: data.accountId, userId: req.userId, isActive: true },
  });
  if (!account) {
    res.status(404).json({ error: 'Account not found' });
    return;
  }

  const connection = await prisma.bankConnection.create({
    data: {
      ...data,
      userId: req.userId,
      consentStatus: 'AUTHORIZED',
    },
    include: { account: { select: { id: true, name: true, currency: true, type: true } } },
  });

  res.status(201).json({ connection });
});

// POST /api/connections/:id/sync
router.post('/:id/sync', async (req: Request, res: Response) => {
  const result = await syncBankConnection(req.params.id, req.userId);
  res.json(result);
});

// PATCH /api/connections/:id
router.patch('/:id', validate(updateConnectionSchema), async (req: Request, res: Response) => {
  const existing = await prisma.bankConnection.findFirst({
    where: { id: req.params.id, userId: req.userId },
  });
  if (!existing) {
    res.status(404).json({ error: 'Bank connection not found' });
    return;
  }

  const data = req.body as z.infer<typeof updateConnectionSchema>;
  const connection = await prisma.bankConnection.update({
    where: { id: req.params.id },
    data,
    include: { account: { select: { id: true, name: true, currency: true, type: true } } },
  });
  res.json({ connection });
});

// DELETE /api/connections/:id
router.delete('/:id', async (req: Request, res: Response) => {
  const existing = await prisma.bankConnection.findFirst({
    where: { id: req.params.id, userId: req.userId },
  });
  if (!existing) {
    res.status(404).json({ error: 'Bank connection not found' });
    return;
  }

  await prisma.bankConnection.delete({ where: { id: req.params.id } });
  res.json({ message: 'Bank connection removed' });
});

export default router;
