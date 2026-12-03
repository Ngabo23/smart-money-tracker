import { Router, Request, Response } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { PrismaClient } from '@prisma/client';
import { TransactionType, serializeTags } from '../types/enums';
import { authMiddleware } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { parseCsvBuffer, CsvColumnMapping } from '../parsers/csvParser';
import { parsePdfBuffer } from '../parsers/pdfParser';
import { parseSmsMessages } from '../parsers/smsParser';

const router = Router();
const prisma = new PrismaClient();

router.use(authMiddleware);

const csvUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter(_req, file, cb) {
    if (
      file.mimetype === 'text/csv' ||
      file.originalname.toLowerCase().endsWith('.csv') ||
      file.mimetype === 'application/vnd.ms-excel'
    ) {
      cb(null, true);
    } else {
      cb(new Error('Only CSV files are accepted'));
    }
  },
});

const pdfUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter(_req, file, cb) {
    if (
      file.mimetype === 'application/pdf' ||
      file.originalname.toLowerCase().endsWith('.pdf')
    ) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF files are accepted'));
    }
  },
});

const smsParseSchema = z.object({
  messages: z.array(z.string().min(1)).min(1, 'At least one message is required'),
});

const smsItemSchema = z.object({
  amount: z.number().positive(),
  type: z.nativeEnum(TransactionType),
  merchant: z.string().nullable().optional(),
  description: z.string(),
  date: z.string().transform((v) => new Date(v)),
  originalText: z.string().optional(),
  raw: z.string().optional(),
  confidence: z.number().optional(),
  categoryId: z.string().nullable().optional(),
});

const smsConfirmSchema = z.object({
  accountId: z.string().min(1, 'Account ID is required'),
  transactions: z.array(smsItemSchema).optional(),
  items: z.array(smsItemSchema).optional(),
});

const uploadBodySchema = z.object({
  accountId: z.string().min(1, 'Account ID is required'),
  mapping: z.string().optional(),
});

async function recalculateAccountBalance(
  tx: Omit<PrismaClient, '$connect' | '$disconnect' | '$on' | '$transaction' | '$use' | '$extends'>,
  accountId: string
) {
  const incomeAgg = await tx.transaction.aggregate({
    where: { accountId, type: TransactionType.INCOME },
    _sum: { amount: true },
  });
  const expenseAgg = await tx.transaction.aggregate({
    where: { accountId, type: TransactionType.EXPENSE },
    _sum: { amount: true },
  });
  const newBalance = (incomeAgg._sum.amount ?? 0) - (expenseAgg._sum.amount ?? 0);

  await tx.account.update({
    where: { id: accountId },
    data: { balance: newBalance },
  });
}

// POST /api/imports/csv
router.post('/csv', csvUpload.single('file'), async (req: Request, res: Response) => {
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
  let mapping: CsvColumnMapping | undefined;
  if (mappingRaw) {
    try {
      mapping = JSON.parse(mappingRaw) as CsvColumnMapping;
    } catch {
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
    parsedTransactions = parseCsvBuffer(req.file.buffer, accountId, req.userId, mapping);
  } catch (err) {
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
        tags: serializeTags(t.tags),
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
router.post('/pdf', pdfUpload.single('file'), async (req: Request, res: Response) => {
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
    parsedResult = await parsePdfBuffer(req.file.buffer, accountId, req.userId);
  } catch (err) {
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
        tags: serializeTags(t.tags),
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
const handleSmsParse = async (req: Request, res: Response) => {
  const { messages } = req.body as z.infer<typeof smsParseSchema>;
  const parsed = parseSmsMessages(messages);

  res.json({
    parsed,
    total: parsed.length,
    unparsed: messages.length - parsed.length,
  });
};

router.post('/sms', validate(smsParseSchema), handleSmsParse);
router.post('/sms/parse', validate(smsParseSchema), handleSmsParse);

// POST /api/imports/sms/confirm — bulk insert confirmed SMS transactions
router.post('/sms/confirm', validate(smsConfirmSchema), async (req: Request, res: Response) => {
  const { accountId, transactions, items } = req.body as z.infer<typeof smsConfirmSchema>;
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
        tags: serializeTags(['sms-import']),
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
router.get('/history', async (req: Request, res: Response) => {
  const logs = await prisma.importLog.findMany({
    where: { userId: req.userId },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
  res.json({ logs });
});

export default router;
