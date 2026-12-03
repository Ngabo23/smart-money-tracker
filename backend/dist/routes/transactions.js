"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const client_1 = require("@prisma/client");
const auth_1 = require("../middleware/auth");
const validate_1 = require("../middleware/validate");
const enums_1 = require("../types/enums");
const router = (0, express_1.Router)();
const prisma = new client_1.PrismaClient();
router.use(auth_1.authMiddleware);
const createTransactionSchema = zod_1.z.object({
    accountId: zod_1.z.string().min(1, 'Account ID is required'),
    date: zod_1.z.string().transform((v) => new Date(v)),
    amount: zod_1.z.number().positive('Amount must be positive'),
    type: zod_1.z.nativeEnum(enums_1.TransactionType),
    categoryId: zod_1.z.string().nullable().optional(),
    description: zod_1.z.string().min(1, 'Description is required'),
    merchant: zod_1.z.string().nullable().optional(),
    notes: zod_1.z.string().nullable().optional(),
    tags: zod_1.z.array(zod_1.z.string()).default([]),
    importSource: zod_1.z.string().optional(),
});
const updateTransactionSchema = zod_1.z.object({
    date: zod_1.z
        .string()
        .transform((v) => new Date(v))
        .optional(),
    amount: zod_1.z.number().positive().optional(),
    type: zod_1.z.nativeEnum(enums_1.TransactionType).optional(),
    categoryId: zod_1.z.string().nullable().optional(),
    description: zod_1.z.string().min(1).optional(),
    merchant: zod_1.z.string().nullable().optional(),
    notes: zod_1.z.string().nullable().optional(),
    tags: zod_1.z.array(zod_1.z.string()).optional(),
});
function applyBalanceDelta(type, amount) {
    if (type === enums_1.TransactionType.INCOME)
        return amount;
    if (type === enums_1.TransactionType.EXPENSE)
        return -amount;
    return 0;
}
function formatTransaction(tx) {
    return { ...tx, tags: (0, enums_1.parseTags)(tx.tags) };
}
// GET /api/transactions
router.get('/', async (req, res) => {
    const { accountId, categoryId, type, from, to, startDate, endDate, search, page = '1', limit = '20', } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10)));
    const skip = (pageNum - 1) * limitNum;
    const where = {
        userId: req.userId,
    };
    if (accountId)
        where.accountId = accountId;
    if (categoryId)
        where.categoryId = categoryId;
    if (type && Object.values(enums_1.TransactionType).includes(type)) {
        where.type = type;
    }
    const fromDate = from || startDate;
    const toDate = to || endDate;
    if (fromDate || toDate) {
        where.date = {};
        if (fromDate)
            where.date.gte = new Date(fromDate);
        if (toDate)
            where.date.lte = new Date(`${toDate.slice(0, 10)}T23:59:59.999Z`);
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
    const totalIncome = aggregates.find((a) => a.type === enums_1.TransactionType.INCOME)?._sum.amount ?? 0;
    const totalExpense = aggregates.find((a) => a.type === enums_1.TransactionType.EXPENSE)?._sum.amount ?? 0;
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
router.post('/', (0, validate_1.validate)(createTransactionSchema), async (req, res) => {
    const data = req.body;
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
                tags: (0, enums_1.serializeTags)(data.tags),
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
router.put('/:id', (0, validate_1.validate)(updateTransactionSchema), async (req, res) => {
    const existing = await prisma.transaction.findFirst({
        where: { id: req.params.id, userId: req.userId },
    });
    if (!existing) {
        res.status(404).json({ error: 'Transaction not found' });
        return;
    }
    const data = req.body;
    const newAmount = data.amount ?? existing.amount;
    const newType = data.type ?? existing.type;
    const oldDelta = applyBalanceDelta(existing.type, existing.amount);
    const newDelta = applyBalanceDelta(newType, newAmount);
    const balanceAdjustment = newDelta - oldDelta;
    const updateData = {
        ...(data.date !== undefined ? { date: data.date } : {}),
        ...(data.amount !== undefined ? { amount: data.amount } : {}),
        ...(data.type !== undefined ? { type: data.type } : {}),
        ...(data.categoryId !== undefined ? { categoryId: data.categoryId } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.merchant !== undefined ? { merchant: data.merchant } : {}),
        ...(data.notes !== undefined ? { notes: data.notes } : {}),
        ...(data.tags !== undefined ? { tags: (0, enums_1.serializeTags)(data.tags) } : {}),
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
router.delete('/:id', async (req, res) => {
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
exports.default = router;
//# sourceMappingURL=transactions.js.map