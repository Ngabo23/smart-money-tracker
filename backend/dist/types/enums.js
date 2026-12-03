"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CategoryType = exports.TransactionType = exports.AccountType = void 0;
exports.serializeTags = serializeTags;
exports.parseTags = parseTags;
exports.AccountType = {
    CHECKING: 'CHECKING',
    SAVINGS: 'SAVINGS',
    CREDIT_CARD: 'CREDIT_CARD',
    CASH: 'CASH',
    INVESTMENT: 'INVESTMENT',
    LOAN: 'LOAN',
};
exports.TransactionType = {
    INCOME: 'INCOME',
    EXPENSE: 'EXPENSE',
    TRANSFER: 'TRANSFER',
};
exports.CategoryType = {
    INCOME: 'INCOME',
    EXPENSE: 'EXPENSE',
};
function serializeTags(tags) {
    return JSON.stringify(tags ?? []);
}
function parseTags(raw) {
    if (Array.isArray(raw))
        return raw;
    if (!raw)
        return [];
    try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    }
    catch {
        return [];
    }
}
//# sourceMappingURL=enums.js.map