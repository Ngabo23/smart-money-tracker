import { PrismaClient } from '@prisma/client';
import { TransactionType, serializeTags } from '../types/enums';

const prisma = new PrismaClient();

interface ProviderFeedItem {
  externalId: string;
  dateOffsetDays: number;
  amount: number;
  type: TransactionType;
  description: string;
  merchant: string;
  categoryHint: string;
}

const PROVIDER_TEMPLATES: Record<string, ProviderFeedItem[]> = {
  PLAID: [
    { externalId: 'plaid-001', dateOffsetDays: 0, amount: 48.90, type: TransactionType.EXPENSE, description: 'Whole Foods Market #104', merchant: 'Whole Foods', categoryHint: 'Food & Dining' },
    { externalId: 'plaid-002', dateOffsetDays: 1, amount: 14.99, type: TransactionType.EXPENSE, description: 'Netflix Monthly Subscription', merchant: 'Netflix', categoryHint: 'Entertainment' },
    { externalId: 'plaid-003', dateOffsetDays: 2, amount: 3250.00, type: TransactionType.INCOME, description: 'Direct Deposit - Payroll', merchant: 'Employer Payroll', categoryHint: 'Salary' },
  ],
  OPEN_BANKING: [
    { externalId: 'ob-001', dateOffsetDays: 0, amount: 32.50, type: TransactionType.EXPENSE, description: 'Uber Trip City Center', merchant: 'Uber', categoryHint: 'Transport' },
    { externalId: 'ob-002', dateOffsetDays: 1, amount: 112.40, type: TransactionType.EXPENSE, description: 'City Electric & Water Bill', merchant: 'City Utilities', categoryHint: 'Utilities' },
    { externalId: 'ob-003', dateOffsetDays: 3, amount: 250.00, type: TransactionType.TRANSFER, description: 'Savings Auto-Transfer', merchant: 'Internal Transfer', categoryHint: '' },
  ],
  FINICITY: [
    { externalId: 'fin-001', dateOffsetDays: 0, amount: 64.25, type: TransactionType.EXPENSE, description: 'Pharmacy & Wellness', merchant: 'CVS Pharmacy', categoryHint: 'Healthcare' },
    { externalId: 'fin-002', dateOffsetDays: 2, amount: 89.00, type: TransactionType.EXPENSE, description: 'Online Retail Order', merchant: 'Amazon', categoryHint: 'Shopping' },
  ],
};

export async function syncBankConnection(connectionId: string, userId?: string) {
  const connection = await prisma.bankConnection.findFirst({
    where: userId ? { id: connectionId, userId } : { id: connectionId },
    include: { account: true },
  });

  if (!connection) {
    throw Object.assign(new Error('Bank connection not found'), { status: 404 });
  }

  if (connection.consentStatus !== 'AUTHORIZED') {
    throw Object.assign(new Error('Connection authorization has been revoked or expired'), { status: 400 });
  }

  const template = PROVIDER_TEMPLATES[connection.provider] ?? PROVIDER_TEMPLATES.OPEN_BANKING;
  const categories = await prisma.category.findMany({ where: { userId: connection.userId } });

  const now = new Date();
  const dateStamp = now.toISOString().slice(0, 10);

  let importedCount = 0;

  await prisma.$transaction(async (tx) => {
    for (const item of template) {
      const externalId = `${connection.id}-${dateStamp}-${item.externalId}`;
      const existing = await tx.transaction.findFirst({
        where: { accountId: connection.accountId, externalId },
      });

      if (existing) continue;

      const txDate = new Date(now);
      txDate.setDate(txDate.getDate() - item.dateOffsetDays);

      const matchedCat = categories.find(
        (c) => c.name.toLowerCase() === item.categoryHint.toLowerCase()
      );

      await tx.transaction.create({
        data: {
          userId: connection.userId,
          accountId: connection.accountId,
          date: txDate,
          amount: item.amount,
          type: item.type,
          categoryId: matchedCat?.id ?? null,
          description: item.description,
          merchant: item.merchant,
          tags: serializeTags(['api-sync', connection.provider.toLowerCase()]),
          importSource: `API:${connection.provider}`,
          externalId,
        },
      });
      importedCount += 1;
    }

    if (importedCount > 0) {
      const incomeAgg = await tx.transaction.aggregate({
        where: { accountId: connection.accountId, type: TransactionType.INCOME },
        _sum: { amount: true },
      });
      const expenseAgg = await tx.transaction.aggregate({
        where: { accountId: connection.accountId, type: TransactionType.EXPENSE },
        _sum: { amount: true },
      });
      const newBalance = (incomeAgg._sum.amount ?? 0) - (expenseAgg._sum.amount ?? 0);

      await tx.account.update({
        where: { id: connection.accountId },
        data: { balance: newBalance },
      });
    }

    await tx.bankConnection.update({
      where: { id: connection.id },
      data: { lastSyncedAt: now },
    });

    await tx.importLog.create({
      data: {
        userId: connection.userId,
        source: `API (${connection.provider})`,
        fileName: connection.institutionName,
        recordCount: importedCount,
        status: 'SUCCESS',
      },
    });
  });

  const updatedConnection = await prisma.bankConnection.findUnique({
    where: { id: connection.id },
    include: { account: { select: { id: true, name: true, currency: true } } },
  });

  return { connection: updatedConnection, importedCount };
}

export async function runScheduledSyncs() {
  const activeConnections = await prisma.bankConnection.findMany({
    where: { consentStatus: 'AUTHORIZED', autoSyncEnabled: true },
  });

  const now = Date.now();
  for (const conn of activeConnections) {
    const lastSync = conn.lastSyncedAt ? conn.lastSyncedAt.getTime() : 0;
    const elapsedHours = (now - lastSync) / (1000 * 60 * 60);
    if (elapsedHours >= conn.syncIntervalHours) {
      try {
        await syncBankConnection(conn.id);
      } catch (err) {
        console.error(`Scheduled sync failed for connection ${conn.id}:`, err);
      }
    }
  }
}
