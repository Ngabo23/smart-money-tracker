"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const client_1 = require("@prisma/client");
const auth_1 = require("../middleware/auth");
const validate_1 = require("../middleware/validate");
const syncService_1 = require("../services/syncService");
const router = (0, express_1.Router)();
const prisma = new client_1.PrismaClient();
router.use(auth_1.authMiddleware);
const createConnectionSchema = zod_1.z.object({
    accountId: zod_1.z.string().min(1, 'Account ID is required'),
    provider: zod_1.z.enum(['PLAID', 'OPEN_BANKING', 'FINICITY']),
    institutionName: zod_1.z.string().min(1, 'Institution name is required'),
    autoSyncEnabled: zod_1.z.boolean().default(true),
    syncIntervalHours: zod_1.z.number().int().min(1).max(168).default(6),
});
const updateConnectionSchema = zod_1.z.object({
    consentStatus: zod_1.z.enum(['AUTHORIZED', 'REVOKED']).optional(),
    autoSyncEnabled: zod_1.z.boolean().optional(),
    syncIntervalHours: zod_1.z.number().int().min(1).max(168).optional(),
});
// GET /api/connections
router.get('/', async (req, res) => {
    const connections = await prisma.bankConnection.findMany({
        where: { userId: req.userId },
        include: { account: { select: { id: true, name: true, currency: true, type: true } } },
        orderBy: { createdAt: 'desc' },
    });
    res.json({ connections });
});
// POST /api/connections
router.post('/', (0, validate_1.validate)(createConnectionSchema), async (req, res) => {
    const data = req.body;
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
router.post('/:id/sync', async (req, res) => {
    const result = await (0, syncService_1.syncBankConnection)(req.params.id, req.userId);
    res.json(result);
});
// PATCH /api/connections/:id
router.patch('/:id', (0, validate_1.validate)(updateConnectionSchema), async (req, res) => {
    const existing = await prisma.bankConnection.findFirst({
        where: { id: req.params.id, userId: req.userId },
    });
    if (!existing) {
        res.status(404).json({ error: 'Bank connection not found' });
        return;
    }
    const data = req.body;
    const connection = await prisma.bankConnection.update({
        where: { id: req.params.id },
        data,
        include: { account: { select: { id: true, name: true, currency: true, type: true } } },
    });
    res.json({ connection });
});
// DELETE /api/connections/:id
router.delete('/:id', async (req, res) => {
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
exports.default = router;
//# sourceMappingURL=connections.js.map