import { parse } from 'csv-parse/sync';
import { TransactionType } from '../types/enums';

export interface ParsedTransaction {
  accountId: string;
  userId: string;
  date: Date;
  amount: number;
  type: TransactionType;
  description: string;
  merchant?: string;
  tags: string[];
  importSource: string;
}

export interface CsvColumnMapping {
  date?: string;
  description?: string;
  amount?: string;
  type?: string;
  merchant?: string;
}

const DATE_FORMATS: Array<(s: string) => Date | null> = [
  // ISO 8601
  (s) => {
    const d = new Date(s);
    return isNaN(d.getTime()) ? null : d;
  },
  // DD/MM/YYYY
  (s) => {
    const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (!m) return null;
    const d = new Date(`${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`);
    return isNaN(d.getTime()) ? null : d;
  },
  // MM-DD-YYYY
  (s) => {
    const m = s.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
    if (!m) return null;
    const d = new Date(`${m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`);
    return isNaN(d.getTime()) ? null : d;
  },
  // DD-Mon-YYYY  e.g. 25-Nov-2026
  (s) => {
    const m = s.match(/^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/);
    if (!m) return null;
    const d = new Date(`${m[1]} ${m[2]} ${m[3]}`);
    return isNaN(d.getTime()) ? null : d;
  },
];

function parseDate(value: string): Date {
  for (const fmt of DATE_FORMATS) {
    const d = fmt(value.trim());
    if (d) return d;
  }
  throw new Error(`Cannot parse date: "${value}"`);
}

function parseAmount(value: string): number {
  const cleaned = value.replace(/[^0-9.-]/g, '');
  const num = parseFloat(cleaned);
  if (isNaN(num)) throw new Error(`Cannot parse amount: "${value}"`);
  return Math.abs(num);
}

function detectColumn(headers: string[], candidates: string[]): string | undefined {
  const normalised = headers.map((h) => h.toLowerCase().trim());
  for (const c of candidates) {
    const idx = normalised.findIndex((h) => h.includes(c.toLowerCase()));
    if (idx !== -1) return headers[idx];
  }
  return undefined;
}

export function parseCsvBuffer(
  buffer: Buffer,
  accountId: string,
  userId: string,
  mapping?: CsvColumnMapping
): ParsedTransaction[] {
  const records = parse(buffer, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  }) as Record<string, string>[];

  if (records.length === 0) return [];

  const headers = Object.keys(records[0]);

  const dateCol = mapping?.date || detectColumn(headers, ['date', 'transaction date', 'txn date', 'posted date']);
  const descCol = mapping?.description || detectColumn(headers, ['description', 'desc', 'details', 'memo', 'narration']);
  const amountCol = mapping?.amount || detectColumn(headers, ['amount', 'sum', 'value']);
  const debitCol = detectColumn(headers, ['debit', 'withdrawal', 'dr']);
  const creditCol = detectColumn(headers, ['credit', 'deposit', 'cr']);
  const merchantCol = mapping?.merchant || detectColumn(headers, ['merchant', 'payee', 'vendor']);
  const typeCol = mapping?.type || detectColumn(headers, ['type', 'transaction type', 'txn type']);

  const results: ParsedTransaction[] = [];

  for (const row of records) {
    try {
      const dateStr = dateCol ? row[dateCol] : '';
      if (!dateStr) continue;

      const date = parseDate(dateStr);
      const description = descCol ? row[descCol] : 'Imported transaction';
      const merchant = merchantCol ? row[merchantCol] : undefined;

      let amount = 0;
      let type: TransactionType = TransactionType.EXPENSE;

      if (!mapping?.amount && debitCol && creditCol) {
        const debitVal = row[debitCol]?.trim();
        const creditVal = row[creditCol]?.trim();

        if (creditVal && creditVal !== '' && creditVal !== '0') {
          amount = parseAmount(creditVal);
          type = TransactionType.INCOME;
        } else if (debitVal && debitVal !== '' && debitVal !== '0') {
          amount = parseAmount(debitVal);
          type = TransactionType.EXPENSE;
        } else {
          continue;
        }
      } else if (amountCol && row[amountCol] !== undefined) {
        const rawAmount = row[amountCol];
        amount = parseAmount(rawAmount);
        if (amount === 0) continue;

        if (typeCol && row[typeCol]) {
          const typeVal = row[typeCol].toLowerCase();
          if (typeVal.includes('transfer')) {
            type = TransactionType.TRANSFER;
          } else if (typeVal.includes('credit') || typeVal.includes('income') || typeVal.includes('deposit')) {
            type = TransactionType.INCOME;
          } else {
            type = TransactionType.EXPENSE;
          }
        } else {
          const rawNum = parseFloat(rawAmount.replace(/[^0-9.-]/g, ''));
          type = rawNum < 0 ? TransactionType.EXPENSE : TransactionType.INCOME;
        }
      } else {
        continue;
      }

      results.push({
        accountId,
        userId,
        date,
        amount,
        type,
        description: description || 'Imported transaction',
        merchant: merchant || undefined,
        tags: ['csv-import'],
        importSource: 'CSV',
      });
    } catch {
      // Skip unparseable rows
    }
  }

  return results;
}
