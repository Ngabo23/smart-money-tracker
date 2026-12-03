"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const multer_1 = __importDefault(require("multer"));
const zod_1 = require("zod");
const client_1 = require("@prisma/client");
const enums_1 = require("../types/enums");
const auth_1 = require("../middleware/auth");
const validate_1 = require("../middleware/validate");
const csvParser_1 = require("../parsers/csvParser");
const pdfParser_1 = require("../parsers/pdfParser");
const smsParser_1 = require("../parsers/smsParser");
const router = (0, express_1.Router)();
const prisma = new client_1.PrismaClient();
router.use(auth_1.authMiddleware);
const csvUpload = (0, multer_1.default)({
    storage: multer_1.default.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 },
    fileFilter(_req, file, cb) {
        if (file.mimetype === 'text/csv' ||
            file.originalname.toLowerCase().endsWith('.csv') ||
            file.mimetype === 'application/vnd.ms-excel') {
            cb(null, true);
        }
        else {
            cb(new Error('Only CSV files are accepted'));
        }
    },
});
const pdfUpload = (0, multer_1.default)({
    storage: multer_1.default.memoryStorage(),
    limits: { fileSize: 15 * 1024 * 1024 },
    fileFilter(_req, file, cb) {
        if (file.mimetype === 'application/pdf' ||
            file.originalname.toLowerCase().endsWith('.pdf')) {
            cb(null, true);
        }
        else {
            cb(new Error('Only PDF files are accepted'));
        }
    },
});
const smsParseSchema = zod_1.z.object({
    messages: zod_1.z.array(zod_1.z.string().min(1)).min(1, 'At least one message is required'),
});
const smsItemSchema = zod_1.z.object({
    amount: zod_1.z.number().positive(),
    type: zod_1.z.nativeEnum(enums_1.TransactionType),
    merchant: zod_1.z.string().nullable().optional(),
    description: zod_1.z.string(),
    date: zod_1.z.string().transform((v) => new Date(v)),
    originalText: zod_1.z.string().optional(),
    raw: zod_1.z.string().optional(),
    confidence: zod_1.z.number().optional(),
    categoryId: zod_1.z.string().nullable().optional(),
});
const smsConfirmSchema = zod_1.z.object({
    accountId: zod_1.z.string().min(1, 'Account ID is required'),
    transactions: zod_1.z.array(smsItemSchema).optional(),
    items: zod_1.z.array(smsItemSchema).optional(),
});
const uploadBodySchema = zod_1.z.object({
    accountId: zod_1.z.string().min(1, 'Account ID is required'),
    mapping: zod_1.z.string().optional(),
});
async function recalculateAccountBalance(tx, accountId) {
    const incomeAgg = await tx.transaction.aggregate({
        where: { accountId, type: enums_1.TransactionType.INCOME },
        _sum: { amount: true },
    });
    const expenseAgg = await tx.transaction.aggregate({
        where: { accountId, type: enums_1.TransactionType.EXPENSE },
        _sum: { amount: true },
    });
    const newBalance = (incomeAgg._sum.amount ?? 0) - (expenseAgg._sum.amount ?? 0);
    await tx.account.update({
        where: { id: accountId },
        data: { balance: newBalance },
    });
}
// POST /api/imports/csv
router.post('/csv', csvUpload.single('file'), async (req, res) => {
    if (!req.file) {
        res.status(400).json({ error: 'No CSV file uploaded' });
        return;
    }
    const parsedBody = uploadBodySchema.safeParse(req.body);
    if (!parsedBody.success) {
        res.status(400).json({ error: 'accountId is required in form data' });
        return;
    }
    const { accountId, mapping: mappingRaw } = parsedBody.data;
    let mapping;
    if (mappingRaw) {
        try {
            mapping = JSON.parse(mappingRaw);
        }
        catch {
            res.status(400).json({ error: 'Invalid column mapping JSON' });
            return;
        }
    }
    const account = await prisma.account.findFirst({
        where: { id: accountId, userId: req.userId, isActive: true },
    });
    if (!account) {
        res.status(404).json({ error: 'Account not found' });
        return;
    }
    let parsedTransactions;
    try {
        parsedTransactions = (0, csvParser_1.parseCsvBuffer)(req.file.buffer, accountId, req.userId, mapping);
    }
    catch (err) {
        res.status(422).json({
            error: 'Failed to parse CSV file',
            detail: err instanceof Error ? err.message : String(err),
        });
        return;
    }
    if (parsedTransactions.length === 0) {
        res.status(422).json({ error: 'No valid transactions found in CSV' });
        return;
    }
    const inserted = await prisma.$transaction(async (tx) => {
        const created = await tx.transaction.createMany({
            data: parsedTransactions.map((t) => ({
                accountId: t.accountId,
                userId: t.userId,
                date: t.date,
                amount: t.amount,
                type: t.type,
                description: t.description,
                merchant: t.merchant,
                tags: (0, enums_1.serializeTags)(t.tags),
                importSource: t.importSource,
            })),
        });
        await recalculateAccountBalance(tx, accountId);
        return created;
    });
    const importLog = await prisma.importLog.create({
        data: {
            userId: req.userId,
            source: 'CSV',
            fileName: req.file.originalname,
            recordCount: inserted.count,
            status: 'SUCCESS',
        },
    });
    res.status(201).json({
        importLog,
        importedCount: inserted.count,
        message: `Successfully imported ${inserted.count} transactions`,
    });
});
// POST /api/imports/pdf
router.post('/pdf', pdfUpload.single('file'), async (req, res) => {
    if (!req.file) {
        res.status(400).json({ error: 'No PDF file uploaded' });
        return;
    }
    const parsedBody = uploadBodySchema.safeParse(req.body);
    if (!parsedBody.success) {
        res.status(400).json({ error: 'accountId is required in form data' });
        return;
    }
    const { accountId } = parsedBody.data;
    const account = await prisma.account.findFirst({
        where: { id: accountId, userId: req.userId, isActive: true },
    });
    if (!account) {
        res.status(404).json({ error: 'Account not found' });
        return;
    }
    let parsedResult;
    try {
        parsedResult = await (0, pdfParser_1.parsePdfBuffer)(req.file.buffer, accountId, req.userId);
    }
    catch (err) {
        res.status(422).json({
            error: 'Failed to parse PDF statement',
            detail: err instanceof Error ? err.message : String(err),
        });
        return;
    }
    if (parsedResult.transactions.length === 0) {
        res.status(422).json({
            error: 'No transaction lines recognized in this PDF statement. Try exporting a CSV from your bank if the PDF is scanned.',
        });
        return;
    }
    const inserted = await prisma.$transaction(async (tx) => {
        const created = await tx.transaction.createMany({
            data: parsedResult.transactions.map((t) => ({
                accountId: t.accountId,
                userId: t.userId,
                date: t.date,
                amount: t.amount,
                type: t.type,
                description: t.description,
                merchant: t.merchant,
                tags: (0, enums_1.serializeTags)(t.tags),
                importSource: t.importSource,
            })),
        });
        await recalculateAccountBalance(tx, accountId);
        return created;
    });
    const importLog = await prisma.importLog.create({
        data: {
            userId: req.userId,
            source: 'PDF',
            fileName: req.file.originalname,
            recordCount: inserted.count,
            status: 'SUCCESS',
        },
    });
    res.status(201).json({
        importLog,
        importedCount: inserted.count,
        pageCount: parsedResult.pageCount,
        message: `Successfully imported ${inserted.count} transactions from ${parsedResult.pageCount} PDF page(s)`,
    });
});
// POST /api/imports/sms (and /sms/parse alias) — parse and preview
const handleSmsParse = async (req, res) => {
    const { messages } = req.body;
    const parsed = (0, smsParser_1.parseSmsMessages)(messages);
    res.json({
        parsed,
        total: parsed.length,
        unparsed: messages.length - parsed.length,
    });
};
router.post('/sms', (0, validate_1.validate)(smsParseSchema), handleSmsParse);
router.post('/sms/parse', (0, validate_1.validate)(smsParseSchema), handleSmsParse);
// POST /api/imports/sms/confirm — bulk insert confirmed SMS transactions
router.post('/sms/confirm', (0, validate_1.validate)(smsConfirmSchema), async (req, res) => {
    const { accountId, transactions, items } = req.body;
    const rows = transactions ?? items ?? [];
    if (rows.length === 0) {
        res.status(400).json({ error: 'At least one transaction is required' });
        return;
    }
    const account = await prisma.account.findFirst({
        where: { id: accountId, userId: req.userId, isActive: true },
    });
    if (!account) {
        res.status(404).json({ error: 'Account not found' });
        return;
    }
    const inserted = await prisma.$transaction(async (tx) => {
        const created = await tx.transaction.createMany({
            data: rows.map((t) => ({
                accountId,
                userId: req.userId,
                date: t.date,
                amount: t.amount,
                type: t.type,
                description: t.description,
                merchant: t.merchant ?? null,
                tags: (0, enums_1.serializeTags)(['sms-import']),
                importSource: 'SMS',
                categoryId: t.categoryId ?? null,
                notes: t.originalText ?? t.raw ?? null,
            })),
        });
        await recalculateAccountBalance(tx, accountId);
        return created;
    });
    const importLog = await prisma.importLog.create({
        data: {
            userId: req.userId,
            source: 'SMS',
            fileName: 'sms-import',
            recordCount: inserted.count,
            status: 'SUCCESS',
        },
    });
    res.status(201).json({
        importLog,
        importedCount: inserted.count,
        message: `Successfully imported ${inserted.count} SMS transactions`,
    });
});
// GET /api/imports/history
router.get('/history', async (req, res) => {
    const logs = await prisma.importLog.findMany({
        where: { userId: req.userId },
        orderBy: { createdAt: 'desc' },
        take: 50,
    });
    res.json({ logs });
});
exports.default = router;
//# sourceMappingURL=imports.js.map