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
export declare function parseCsvBuffer(buffer: Buffer, accountId: string, userId: string, mapping?: CsvColumnMapping): ParsedTransaction[];
//# sourceMappingURL=csvParser.d.ts.map