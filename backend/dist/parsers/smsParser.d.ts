import { TransactionType } from '../types/enums';
export interface ParsedSmsTransaction {
    amount: number;
    type: TransactionType;
    merchant: string;
    description: string;
    date: Date;
    originalText: string;
    confidence: number;
}
export declare function parseSmsMessages(messages: string[]): ParsedSmsTransaction[];
//# sourceMappingURL=smsParser.d.ts.map