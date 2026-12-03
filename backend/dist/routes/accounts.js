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
const createAccountSchema = zod_1.z.object({
    name: zod_1.z.string().min(1, 'Account name is required'),
    type: zod_1.z.nativeEnum(enums_1.AccountType),
    currency: zod_1.z.string().default('USD'),
    balance: zod_1.z.number().default(0),
    color: zod_1.z.string().default('#6366f1'),
});
const updateAccountSchema = zod_1.z.object({
    name: zod_1.z.string().min(1).optional(),
    type: zod_1.z.nativeEnum(enums_1.AccountType).optional(),
    currency: zod_1.z.string().optional(),
    balance: zod_1.z.number().optional(),
    color: zod_1.z.string().optional(),
    isActive: zod_1.z.boolean().optional(),
});
// GET /api/accounts
router.get('/', async (req, res) => {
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
router.post('/', (0, validate_1.validate)(createAccountSchema), async (req, res) => {
    const data = req.body;
    const account = await prisma.account.create({
        data: {
            ...data,
            userId: req.userId,
        },
    });
    res.status(201).json({ account });
});
// GET /api/accounts/:id
router.get('/:id', async (req, res) => {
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
router.put('/:id', (0, validate_1.validate)(updateAccountSchema), async (req, res) => {
    const existing = await prisma.account.findFirst({
        where: { id: req.params.id, userId: req.userId },
    });
    if (!existing) {
        res.status(404).json({ error: 'Account not found' });
        return;
    }
    const data = req.body;
    const account = await prisma.account.update({
        where: { id: req.params.id },
        data,
    });
    res.json({ account });
});
// DELETE /api/accounts/:id  (soft delete)
router.delete('/:id', async (req, res) => {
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
exports.default = router;
//# sourceMappingURL=accounts.js.map