"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseSmsMessages = parseSmsMessages;
const enums_1 = require("../types/enums");
function parseAmount(value) {
    return Math.abs(parseFloat(value.replace(/[^0-9.]/g, '')));
}
function parseDateFromMatch(day, month, year) {
    const monthNames = {
        jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
        jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
    };
    const monthNum = isNaN(Number(month))
        ? monthNames[month.toLowerCase().slice(0, 3)] ?? new Date().getMonth()
        : parseInt(month, 10) - 1;
    return new Date(parseInt(year, 10), monthNum, parseInt(day, 10));
}
const SMS_PATTERNS = [
    // "Your account has been debited with $500 at AMAZON on 25-Nov-2026"
    {
        regex: /(?:account\s+has\s+been\s+debited\s+with|debited\s+with)\s+[\$£€]?([\d,]+\.?\d*)\s+(?:at\s+([A-Za-z0-9\s&'-]+?))?\s+on\s+(\d{1,2})[-\/]([A-Za-z]{3,}|\d{1,2})[-\/](\d{2,4})/i,
        extract(match, original) {
            const amount = parseAmount(match[1]);
            if (!amount)
                return null;
            const merchant = match[2]?.trim() || 'Unknown';
            const date = parseDateFromMatch(match[3], match[4], match[5]);
            return {
                amount,
                type: enums_1.TransactionType.EXPENSE,
                merchant,
                description: `Debit at ${merchant}`,
                date,
                originalText: original,
                confidence: 0.95,
            };
        },
    },
    // "Credit of $1,200.00 received in your account from SALARY"
    {
        regex: /credit\s+of\s+[\$£€]?([\d,]+\.?\d*)\s+received\s+(?:in\s+your\s+account\s+)?from\s+([A-Za-z0-9\s&'-]+)/i,
        extract(match, original) {
            const amount = parseAmount(match[1]);
            if (!amount)
                return null;
            const merchant = match[2]?.trim() || 'Unknown';
            return {
                amount,
                type: enums_1.TransactionType.INCOME,
                merchant,
                description: `Credit from ${merchant}`,
                date: new Date(),
                originalText: original,
                confidence: 0.9,
            };
        },
    },
    // "Transaction of $75.50 at GROCERY STORE. Balance: $2,450.00"
    {
        regex: /transaction\s+of\s+[\$£€]?([\d,]+\.?\d*)\s+at\s+([A-Za-z0-9\s&'-]+?)\.?\s+balance/i,
        extract(match, original) {
            const amount = parseAmount(match[1]);
            if (!amount)
                return null;
            const merchant = match[2]?.trim() || 'Unknown';
            return {
                amount,
                type: enums_1.TransactionType.EXPENSE,
                merchant,
                description: `Transaction at ${merchant}`,
                date: new Date(),
                originalText: original,
                confidence: 0.85,
            };
        },
    },
    // "Debit: $200. Merchant: ATM Withdrawal. Date: 26/11/2026"
    {
        regex: /debit[:\s]+[\$£€]?([\d,]+\.?\d*)[\.\s]+merchant[:\s]+([A-Za-z0-9\s&'-]+?)[\.\s]+date[:\s]+(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})/i,
        extract(match, original) {
            const amount = parseAmount(match[1]);
            if (!amount)
                return null;
            const merchant = match[2]?.trim() || 'Unknown';
            const date = parseDateFromMatch(match[3], match[4], match[5]);
            return {
                amount,
                type: enums_1.TransactionType.EXPENSE,
                merchant,
                description: `Debit - ${merchant}`,
                date,
                originalText: original,
                confidence: 0.95,
            };
        },
    },
    // "INR 500.00 debited from a/c XXXX1234 for purchase at BIG BAZAAR"
    {
        regex: /(?:[A-Z]{2,3}\s+)?([\d,]+\.?\d*)\s+debited\s+(?:from\s+[a-z\/]+\s+[X\d]+\s+)?for\s+(?:purchase\s+at|payment\s+to)\s+([A-Za-z0-9\s&'-]+)/i,
        extract(match, original) {
            const amount = parseAmount(match[1]);
            if (!amount)
                return null;
            const merchant = match[2]?.trim() || 'Unknown';
            return {
                amount,
                type: enums_1.TransactionType.EXPENSE,
                merchant,
                description: `Purchase at ${merchant}`,
                date: new Date(),
                originalText: original,
                confidence: 0.88,
            };
        },
    },
    // "credited with $500" generic
    {
        regex: /credited\s+with\s+[\$£€]?([\d,]+\.?\d*)/i,
        extract(match, original) {
            const amount = parseAmount(match[1]);
            if (!amount)
                return null;
            return {
                amount,
                type: enums_1.TransactionType.INCOME,
                merchant: 'Unknown',
                description: `Credit of ${match[1]}`,
                date: new Date(),
                originalText: original,
                confidence: 0.6,
            };
        },
    },
    // Generic: find currency amount + debit/credit keyword
    {
        regex: /(debit(?:ed)?|credit(?:ed)?|withdrawal|deposit)[:\s]+[\$£€]?([\d,]+\.?\d*)/i,
        extract(match, original) {
            const isDebit = /debit|withdrawal/i.test(match[1]);
            const amount = parseAmount(match[2]);
            if (!amount)
                return null;
            // Try to extract date from the original text
            const dateMatch = original.match(/(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})/);
            const date = dateMatch
                ? parseDateFromMatch(dateMatch[1], dateMatch[2], dateMatch[3])
                : new Date();
            // Try to extract merchant
            const merchantMatch = original.match(/(?:at|from|to|merchant[:\s]+)\s*([A-Z][A-Za-z0-9\s&'-]{2,30})/);
            const merchant = merchantMatch ? merchantMatch[1].trim() : 'Unknown';
            return {
                amount,
                type: isDebit ? enums_1.TransactionType.EXPENSE : enums_1.TransactionType.INCOME,
                merchant,
                description: `${isDebit ? 'Debit' : 'Credit'} - ${merchant}`,
                date,
                originalText: original,
                confidence: 0.5,
            };
        },
    },
];
function parseSmsMessages(messages) {
    const results = [];
    for (const message of messages) {
        let bestMatch = null;
        let bestConfidence = 0;
        for (const pattern of SMS_PATTERNS) {
            const match = message.match(pattern.regex);
            if (match) {
                const parsed = pattern.extract(match, message);
                if (parsed && parsed.confidence > bestConfidence) {
                    bestMatch = parsed;
                    bestConfidence = parsed.confidence;
                }
            }
        }
        if (bestMatch) {
            results.push(bestMatch);
        }
    }
    return results;
}
//# sourceMappingURL=smsParser.js.map