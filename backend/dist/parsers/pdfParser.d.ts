import { TransactionType } from '../types/enums';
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
export declare function parsePdfBuffer(buffer: Buffer, accountId: string, userId: string): Promise<{
    transactions: ParsedPdfTransaction[];
    pageCount: number;
}>;
//# sourceMappingURL=pdfParser.d.ts.map