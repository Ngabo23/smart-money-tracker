"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const zod_1 = require("zod");
const client_1 = require("@prisma/client");
const validate_1 = require("../middleware/validate");
const auth_1 = require("../middleware/auth");
const tokenService_1 = require("../services/tokenService");
const router = (0, express_1.Router)();
const prisma = new client_1.PrismaClient();
const registerSchema = zod_1.z.object({
    email: zod_1.z.string().email('Invalid email address'),
    password: zod_1.z.string().min(6, 'Password must be at least 6 characters'),
    name: zod_1.z.string().min(1, 'Name is required'),
});
const loginSchema = zod_1.z.object({
    email: zod_1.z.string().email('Invalid email address'),
    password: zod_1.z.string().min(1, 'Password is required'),
});
const refreshSchema = zod_1.z.object({
    refreshToken: zod_1.z.string().min(1, 'Refresh token is required'),
});
const updateProfileSchema = zod_1.z.object({
    name: zod_1.z.string().min(1, 'Name is required').optional(),
    currency: zod_1.z.string().min(3).max(5).optional(),
    dateFormat: zod_1.z.string().min(1).optional(),
});
const DEFAULT_CATEGORIES = [
    { name: 'Food & Dining', color: '#f59e0b', icon: '🍔', type: 'EXPENSE' },
    { name: 'Transport', color: '#3b82f6', icon: '🚗', type: 'EXPENSE' },
    { name: 'Housing', color: '#8b5cf6', icon: '🏠', type: 'EXPENSE' },
    { name: 'Healthcare', color: '#ef4444', icon: '🏥', type: 'EXPENSE' },
    { name: 'Entertainment', color: '#ec4899', icon: '🎬', type: 'EXPENSE' },
    { name: 'Shopping', color: '#06b6d4', icon: '🛍️', type: 'EXPENSE' },
    { name: 'Utilities', color: '#84cc16', icon: '⚡', type: 'EXPENSE' },
    { name: 'Salary', color: '#22c55e', icon: '💰', type: 'INCOME' },
    { name: 'Other Income', color: '#10b981', icon: '📈', type: 'INCOME' },
];
// POST /api/auth/register
router.post('/register', (0, validate_1.validate)(registerSchema), async (req, res) => {
    const { email, password, name } = req.body;
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
        res.status(409).json({ error: 'Email already in use' });
        return;
    }
    const passwordHash = await bcryptjs_1.default.hash(password, 10);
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
    const accessToken = (0, tokenService_1.generateAccessToken)(user.id);
    const refreshToken = (0, tokenService_1.generateRefreshToken)(user.id);
    res.status(201).json({ user, accessToken, refreshToken });
});
// POST /api/auth/login
router.post('/login', (0, validate_1.validate)(loginSchema), async (req, res) => {
    const { email, password } = req.body;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
        res.status(401).json({ error: 'Invalid email or password' });
        return;
    }
    const passwordValid = await bcryptjs_1.default.compare(password, user.passwordHash);
    if (!passwordValid) {
        res.status(401).json({ error: 'Invalid email or password' });
        return;
    }
    const accessToken = (0, tokenService_1.generateAccessToken)(user.id);
    const refreshToken = (0, tokenService_1.generateRefreshToken)(user.id);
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
router.post('/refresh', (0, validate_1.validate)(refreshSchema), async (req, res) => {
    const { refreshToken } = req.body;
    try {
        const { userId } = (0, tokenService_1.verifyRefreshToken)(refreshToken);
        const user = await prisma.user.findUnique({ where: { id: userId } });
        if (!user) {
            res.status(401).json({ error: 'User not found' });
            return;
        }
        const accessToken = (0, tokenService_1.generateAccessToken)(userId);
        const nextRefreshToken = (0, tokenService_1.generateRefreshToken)(userId);
        res.json({ accessToken, refreshToken: nextRefreshToken });
    }
    catch {
        res.status(401).json({ error: 'Invalid or expired refresh token' });
    }
});
// POST /api/auth/logout
router.post('/logout', (_req, res) => {
    res.json({ message: 'Logged out successfully' });
});
// GET /api/auth/me
router.get('/me', auth_1.authMiddleware, async (req, res) => {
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
router.put('/me', auth_1.authMiddleware, (0, validate_1.validate)(updateProfileSchema), async (req, res) => {
    const data = req.body;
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
exports.default = router;
//# sourceMappingURL=auth.js.map