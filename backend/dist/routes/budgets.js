"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const client_1 = require("@prisma/client");
const enums_1 = require("../types/enums");
const auth_1 = require("../middleware/auth");
const validate_1 = require("../middleware/validate");
const router = (0, express_1.Router)();
const prisma = new client_1.PrismaClient();
router.use(auth_1.authMiddleware);
const createBudgetSchema = zod_1.z.object({
    categoryId: zod_1.z.string().min(1, 'Category ID is required'),
    month: zod_1.z.number().int().min(1).max(12),
    year: zod_1.z.number().int().min(2000).max(2100),
    limitAmount: zod_1.z.number().positive('Limit amount must be positive'),
});
const updateBudgetSchema = zod_1.z.object({
    limitAmount: zod_1.z.number().positive().optional(),
    spentAmount: zod_1.z.number().min(0).optional(),
});
// GET /api/budgets/status
router.get('/status', async (req, res) => {
    const now = new Date();
    const month = parseInt(req.query.month || String(now.getMonth() + 1), 10);
    const year = parseInt(req.query.year || String(now.getFullYear()), 10);
    const budgets = await prisma.budget.findMany({
        where: { userId: req.userId, month, year },
        include: { category: true },
    });
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0, 23, 59, 59);
    const budgetsWithStatus = await Promise.all(budgets.map(async (budget) => {
        const spent = await prisma.transaction.aggregate({
            where: {
                userId: req.userId,
                categoryId: budget.categoryId,
                type: enums_1.TransactionType.EXPENSE,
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
            status: percentage >= 100 ? 'exceeded' : percentage >= 80 ? 'warning' : 'healthy',
        };
    }));
    res.json({ budgets: budgetsWithStatus, month, year });
});
// GET /api/budgets
router.get('/', async (req, res) => {
    const now = new Date();
    const month = parseInt(req.query.month || String(now.getMonth() + 1), 10);
    const year = parseInt(req.query.year || String(now.getFullYear()), 10);
    const budgets = await prisma.budget.findMany({
        where: { userId: req.userId, month, year },
        include: { category: true },
        orderBy: { createdAt: 'asc' },
    });
    res.json({ budgets, month, year });
});
// POST /api/budgets
router.post('/', (0, validate_1.validate)(createBudgetSchema), async (req, res) => {
    const data = req.body;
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
router.put('/:id', (0, validate_1.validate)(updateBudgetSchema), async (req, res) => {
    const existing = await prisma.budget.findFirst({
        where: { id: req.params.id, userId: req.userId },
    });
    if (!existing) {
        res.status(404).json({ error: 'Budget not found' });
        return;
    }
    const data = req.body;
    const budget = await prisma.budget.update({
        where: { id: req.params.id },
        data,
        include: { category: true },
    });
    res.json({ budget });
});
// DELETE /api/budgets/:id
router.delete('/:id', async (req, res) => {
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
exports.default = router;
//# sourceMappingURL=budgets.js.map