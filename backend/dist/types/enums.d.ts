export declare const AccountType: {
    readonly CHECKING: "CHECKING";
    readonly SAVINGS: "SAVINGS";
    readonly CREDIT_CARD: "CREDIT_CARD";
    readonly CASH: "CASH";
    readonly INVESTMENT: "INVESTMENT";
    readonly LOAN: "LOAN";
};
export type AccountType = (typeof AccountType)[keyof typeof AccountType];
export declare const TransactionType: {
    readonly INCOME: "INCOME";
    readonly EXPENSE: "EXPENSE";
    readonly TRANSFER: "TRANSFER";
};
export type TransactionType = (typeof TransactionType)[keyof typeof TransactionType];
export declare const CategoryType: {
    readonly INCOME: "INCOME";
    readonly EXPENSE: "EXPENSE";
};
export type CategoryType = (typeof CategoryType)[keyof typeof CategoryType];
export declare function serializeTags(tags?: string[]): string;
export declare function parseTags(raw: string | string[] | null | undefined): string[];
//# sourceMappingURL=enums.d.ts.map