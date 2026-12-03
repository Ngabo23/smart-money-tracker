import { TransactionType } from '../types/enums';

// pdf-parse has CommonJS export
// eslint-disable-next-line @typescript-eslint/no-var-requires
const pdfParse = require('pdf-parse') as (buffer: Buffer) => Promise<{ text: string; numpages: number }>;

export interface ParsedPdfTransaction {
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

const MONTH_MAP: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
  jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
};

function parseFlexibleDate(raw: string): Date | null {
  const s = raw.trim();

  // YYYY-MM-DD or YYYY/MM/DD
  let m = s.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})$/);
  if (m) {
    const d = new Date(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10));
    return isNaN(d.getTime()) ? null : d;
  }

  // DD/MM/YYYY or MM/DD/YYYY or DD-MM-YYYY
  m = s.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{2,4})$/);
  if (m) {
    const first = parseInt(m[1], 10);
    const second = parseInt(m[2], 10);
    const yr = m[3].length === 2 ? 2000 + parseInt(m[3], 10) : parseInt(m[3], 10);
    const month = first > 12 ? second - 1 : first - 1;
    const day = first > 12 ? first : second;
    const d = new Date(yr, month, day);
    return isNaN(d.getTime()) ? null : d;
  }

  // DD Mon YYYY or Mon DD, YYYY
  m = s.match(/^(\d{1,2})\s+([A-Za-z]{3,})\s+(\d{4})$/);
  if (m) {
    const mon = MONTH_MAP[m[2].toLowerCase().slice(0, 3)];
    if (mon !== undefined) {
      return new Date(parseInt(m[3], 10), mon, parseInt(m[1], 10));
    }
  }

  m = s.match(/^([A-Za-z]{3,})\s+(\d{1,2}),?\s+(\d{4})$/);
  if (m) {
    const mon = MONTH_MAP[m[1].toLowerCase().slice(0, 3)];
    if (mon !== undefined) {
      return new Date(parseInt(m[3], 10), mon, parseInt(m[2], 10));
    }
  }

  return null;
}

const LINE_PATTERNS = [
  // e.g. "2026-11-20  STARBUCKS COFFEE  -$6.75" or "11/20/2026 Amazon Prime -14.99"
  /^(\d{4}[-\/]\d{1,2}[-\/]\d{1,2}|\d{1,2}[-\/]\d{1,2}[-\/]\d{2,4})\s+(.+?)\s+([+-]?[\$£€]?[\d,]+\.\d{2})\s*(CR|DR|CREDIT|DEBIT)?$/i,
  // e.g. "20 Nov 2026 Direct Deposit Salary 3,500.00 CR"
  /^(\d{1,2}\s+[A-Za-z]{3,}\s+\d{4})\s+(.+?)\s+([+-]?[\$£€]?[\d,]+\.\d{2})\s*(CR|DR|CREDIT|DEBIT)?$/i,
  // e.g. "Nov 20, 2026 Whole Foods Market $84.20"
  /^([A-Za-z]{3,}\s+\d{1,2},?\s+\d{4})\s+(.+?)\s+([+-]?[\$£€]?[\d,]+\.\d{2})\s*(CR|DR|CREDIT|DEBIT)?$/i,
];

export async function parsePdfBuffer(
  buffer: Buffer,
  accountId: string,
  userId: string
): Promise<{ transactions: ParsedPdfTransaction[]; pageCount: number }> {
  const data = await pdfParse(buffer);
  const lines = data.text
    .split(/\r?\n/)
    .map((l) => l.trim().replace(/\s{2,}/g, ' '))
    .filter(Boolean);

  const transactions: ParsedPdfTransaction[] = [];

  for (const line of lines) {
    for (const pattern of LINE_PATTERNS) {
      const match = line.match(pattern);
      if (!match) continue;

      const date = parseFlexibleDate(match[1]);
      if (!date) continue;

      const description = match[2].trim();
      if (!description || /balance\s+(forward|brought|total)/i.test(description)) continue;

      const rawAmt = match[3].replace(/[\$£€,]/g, '');
      const numeric = parseFloat(rawAmt);
      if (isNaN(numeric) || numeric === 0) continue;

      const indicator = (match[4] || '').toUpperCase();
      let type: TransactionType;
      if (indicator === 'CR' || indicator === 'CREDIT') {
        type = TransactionType.INCOME;
      } else if (indicator === 'DR' || indicator === 'DEBIT') {
        type = TransactionType.EXPENSE;
      } else if (rawAmt.startsWith('+')) {
        type = TransactionType.INCOME;
      } else if (rawAmt.startsWith('-')) {
        type = TransactionType.EXPENSE;
      } else if (/(salary|payroll|deposit|refund|interest|dividend|credit)/i.test(description)) {
        type = TransactionType.INCOME;
      } else {
        type = TransactionType.EXPENSE;
      }

      transactions.push({
        accountId,
        userId,
        date,
        amount: Math.abs(numeric),
        type,
        description,
        merchant: description.split(/\s{2,}|#/)[0].slice(0, 48),
        tags: ['pdf-import'],
        importSource: 'PDF',
      });
      break;
    }
  }

  return { transactions, pageCount: data.numpages };
}
