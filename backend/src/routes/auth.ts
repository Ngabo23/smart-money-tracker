import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { PrismaClient } from '@prisma/client';
import { validate } from '../middleware/validate';
import { authMiddleware } from '../middleware/auth';
import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
} from '../services/tokenService';

const router = Router();
const prisma = new PrismaClient();

const registerSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  name: z.string().min(1, 'Name is required'),
});

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
});

const updateProfileSchema = z.object({
  name: z.string().min(1, 'Name is required').optional(),
  currency: z.string().min(3).max(5).optional(),
  dateFormat: z.string().min(1).optional(),
});

const DEFAULT_CATEGORIES = [
  { name: 'Food & Dining', color: '#f59e0b', icon: '🍔', type: 'EXPENSE' as const },
  { name: 'Transport', color: '#3b82f6', icon: '🚗', type: 'EXPENSE' as const },
  { name: 'Housing', color: '#8b5cf6', icon: '🏠', type: 'EXPENSE' as const },
  { name: 'Healthcare', color: '#ef4444', icon: '🏥', type: 'EXPENSE' as const },
  { name: 'Entertainment', color: '#ec4899', icon: '🎬', type: 'EXPENSE' as const },
  { name: 'Shopping', color: '#06b6d4', icon: '🛍️', type: 'EXPENSE' as const },
  { name: 'Utilities', color: '#84cc16', icon: '⚡', type: 'EXPENSE' as const },
  { name: 'Salary', color: '#22c55e', icon: '💰', type: 'INCOME' as const },
  { name: 'Other Income', color: '#10b981', icon: '📈', type: 'INCOME' as const },
];

// POST /api/auth/register
router.post('/register', validate(registerSchema), async (req: Request, res: Response) => {
  const { email, password, name } = req.body as z.infer<typeof registerSchema>;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    res.status(409).json({ error: 'Email already in use' });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const user = await prisma.user.create({
    data: {
      email,
      passwordHash,
      name,
      categories: {
        create: DEFAULT_CATEGORIES,
      },
    },
    select: {
      id: true,
      email: true,
      name: true,
      currency: true,
      dateFormat: true,
      createdAt: true,
    },
  });

  const accessToken = generateAccessToken(user.id);
  const refreshToken = generateRefreshToken(user.id);

  res.status(201).json({ user, accessToken, refreshToken });
});

// POST /api/auth/login
router.post('/login', validate(loginSchema), async (req: Request, res: Response) => {
  const { email, password } = req.body as z.infer<typeof loginSchema>;

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    res.status(401).json({ error: 'Invalid email or password' });
    return;
  }

  const passwordValid = await bcrypt.compare(password, user.passwordHash);
  if (!passwordValid) {
    res.status(401).json({ error: 'Invalid email or password' });
    return;
  }

  const accessToken = generateAccessToken(user.id);
  const refreshToken = generateRefreshToken(user.id);

  res.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      currency: user.currency,
      dateFormat: user.dateFormat,
      createdAt: user.createdAt,
    },
    accessToken,
    refreshToken,
  });
});

// POST /api/auth/refresh
router.post('/refresh', validate(refreshSchema), async (req: Request, res: Response) => {
  const { refreshToken } = req.body as z.infer<typeof refreshSchema>;

  try {
    const { userId } = verifyRefreshToken(refreshToken);
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      res.status(401).json({ error: 'User not found' });
      return;
    }
    const accessToken = generateAccessToken(userId);
    const nextRefreshToken = generateRefreshToken(userId);
    res.json({ accessToken, refreshToken: nextRefreshToken });
  } catch {
    res.status(401).json({ error: 'Invalid or expired refresh token' });
  }
});

// POST /api/auth/logout
router.post('/logout', (_req: Request, res: Response) => {
  res.json({ message: 'Logged out successfully' });
});

// GET /api/auth/me
router.get('/me', authMiddleware, async (req: Request, res: Response) => {
  const user = await prisma.user.findUnique({
    where: { id: req.userId },
    select: {
      id: true,
      email: true,
      name: true,
      currency: true,
      dateFormat: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }

  res.json({ user });
});

// PUT /api/auth/me
router.put('/me', authMiddleware, validate(updateProfileSchema), async (req: Request, res: Response) => {
  const data = req.body as z.infer<typeof updateProfileSchema>;

  const user = await prisma.user.update({
    where: { id: req.userId },
    data,
    select: {
      id: true,
      email: true,
      name: true,
      currency: true,
      dateFormat: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  res.json({ user });
});

export default router;
