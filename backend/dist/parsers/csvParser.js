"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseCsvBuffer = parseCsvBuffer;
const sync_1 = require("csv-parse/sync");
const enums_1 = require("../types/enums");
const DATE_FORMATS = [
    // ISO 8601
    (s) => {
        const d = new Date(s);
        return isNaN(d.getTime()) ? null : d;
    },
    // DD/MM/YYYY
    (s) => {
        const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
        if (!m)
            return null;
        const d = new Date(`${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`);
        return isNaN(d.getTime()) ? null : d;
    },
    // MM-DD-YYYY
    (s) => {
        const m = s.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
        if (!m)
            return null;
        const d = new Date(`${m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`);
        return isNaN(d.getTime()) ? null : d;
    },
    // DD-Mon-YYYY  e.g. 25-Nov-2026
    (s) => {
        const m = s.match(/^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/);
        if (!m)
            return null;
        const d = new Date(`${m[1]} ${m[2]} ${m[3]}`);
        return isNaN(d.getTime()) ? null : d;
    },
];
function parseDate(value) {
    for (const fmt of DATE_FORMATS) {
        const d = fmt(value.trim());
        if (d)
            return d;
    }
    throw new Error(`Cannot parse date: "${value}"`);
}
function parseAmount(value) {
    const cleaned = value.replace(/[^0-9.-]/g, '');
    const num = parseFloat(cleaned);
    if (isNaN(num))
        throw new Error(`Cannot parse amount: "${value}"`);
    return Math.abs(num);
}
function detectColumn(headers, candidates) {
    const normalised = headers.map((h) => h.toLowerCase().trim());
    for (const c of candidates) {
        const idx = normalised.findIndex((h) => h.includes(c.toLowerCase()));
        if (idx !== -1)
            return headers[idx];
    }
    return undefined;
}
function parseCsvBuffer(buffer, accountId, userId, mapping) {
    const records = (0, sync_1.parse)(buffer, {
        columns: true,
        skip_empty_lines: true,
        trim: true,
    });
    if (records.length === 0)
        return [];
    const headers = Object.keys(records[0]);
    const dateCol = mapping?.date || detectColumn(headers, ['date', 'transaction date', 'txn date', 'posted date']);
    const descCol = mapping?.description || detectColumn(headers, ['description', 'desc', 'details', 'memo', 'narration']);
    const amountCol = mapping?.amount || detectColumn(headers, ['amount', 'sum', 'value']);
    const debitCol = detectColumn(headers, ['debit', 'withdrawal', 'dr']);
    const creditCol = detectColumn(headers, ['credit', 'deposit', 'cr']);
    const merchantCol = mapping?.merchant || detectColumn(headers, ['merchant', 'payee', 'vendor']);
    const typeCol = mapping?.type || detectColumn(headers, ['type', 'transaction type', 'txn type']);
    const results = [];
    for (const row of records) {
        try {
            const dateStr = dateCol ? row[dateCol] : '';
            if (!dateStr)
                continue;
            const date = parseDate(dateStr);
            const description = descCol ? row[descCol] : 'Imported transaction';
            const merchant = merchantCol ? row[merchantCol] : undefined;
            let amount = 0;
            let type = enums_1.TransactionType.EXPENSE;
            if (!mapping?.amount && debitCol && creditCol) {
                const debitVal = row[debitCol]?.trim();
                const creditVal = row[creditCol]?.trim();
                if (creditVal && creditVal !== '' && creditVal !== '0') {
                    amount = parseAmount(creditVal);
                    type = enums_1.TransactionType.INCOME;
                }
                else if (debitVal && debitVal !== '' && debitVal !== '0') {
                    amount = parseAmount(debitVal);
                    type = enums_1.TransactionType.EXPENSE;
                }
                else {
                    continue;
                }
            }
            else if (amountCol && row[amountCol] !== undefined) {
                const rawAmount = row[amountCol];
                amount = parseAmount(rawAmount);
                if (amount === 0)
                    continue;
                if (typeCol && row[typeCol]) {
                    const typeVal = row[typeCol].toLowerCase();
                    if (typeVal.includes('transfer')) {
                        type = enums_1.TransactionType.TRANSFER;
                    }
                    else if (typeVal.includes('credit') || typeVal.includes('income') || typeVal.includes('deposit')) {
                        type = enums_1.TransactionType.INCOME;
                    }
                    else {
                        type = enums_1.TransactionType.EXPENSE;
                    }
                }
                else {
                    const rawNum = parseFloat(rawAmount.replace(/[^0-9.-]/g, ''));
                    type = rawNum < 0 ? enums_1.TransactionType.EXPENSE : enums_1.TransactionType.INCOME;
                }
            }
            else {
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
        }
        catch {
            // Skip unparseable rows
        }
    }
    return results;
}
//# sourceMappingURL=csvParser.js.map