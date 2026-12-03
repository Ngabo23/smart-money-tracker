import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { PrismaClient } from '@prisma/client';
import { CategoryType } from '../types/enums';
import { authMiddleware } from '../middleware/auth';
import { validate } from '../middleware/validate';

const router = Router();
const prisma = new PrismaClient();

router.use(authMiddleware);

const createCategorySchema = z.object({
  name: z.string().min(1, 'Category name is required'),
  color: z.string().default('#6366f1'),
  icon: z.string().optional(),
  type: z.nativeEnum(CategoryType),
});

const updateCategorySchema = z.object({
  name: z.string().min(1).optional(),
  color: z.string().optional(),
  icon: z.string().optional(),
  type: z.nativeEnum(CategoryType).optional(),
});

// GET /api/categories
router.get('/', async (req: Request, res: Response) => {
  const categories = await prisma.category.findMany({
    where: { userId: req.userId },
    orderBy: [{ type: 'asc' }, { name: 'asc' }],
    include: {
      _count: { select: { transactions: true } },
    },
  });
  res.json({ categories });
});

// POST /api/categories
router.post('/', validate(createCategorySchema), async (req: Request, res: Response) => {
  const data = req.body as z.infer<typeof createCategorySchema>;
  const category = await prisma.category.create({
    data: { ...data, userId: req.userId },
  });
  res.status(201).json({ category });
});

// GET /api/categories/:id
router.get('/:id', async (req: Request, res: Response) => {
  const category = await prisma.category.findFirst({
    where: { id: req.params.id, userId: req.userId },
    include: {
      _count: { select: { transactions: true } },
    },
  });
  if (!category) {
    res.status(404).json({ error: 'Category not found' });
    return;
  }
  res.json({ category });
});

// PUT /api/categories/:id
router.put('/:id', validate(updateCategorySchema), async (req: Request, res: Response) => {
  const existing = await prisma.category.findFirst({
    where: { id: req.params.id, userId: req.userId },
  });
  if (!existing) {
    res.status(404).json({ error: 'Category not found' });
    return;
  }
  const data = req.body as z.infer<typeof updateCategorySchema>;
  const category = await prisma.category.update({ where: { id: req.params.id }, data });
  res.json({ category });
});

// DELETE /api/categories/:id
router.delete('/:id', async (req: Request, res: Response) => {
  const existing = await prisma.category.findFirst({
    where: { id: req.params.id, userId: req.userId },
  });
  if (!existing) {
    res.status(404).json({ error: 'Category not found' });
    return;
  }
  await prisma.category.delete({ where: { id: req.params.id } });
  res.json({ message: 'Category deleted successfully' });
});

export default router;
