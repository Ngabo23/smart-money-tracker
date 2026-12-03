export declare function syncBankConnection(connectionId: string, userId?: string): Promise<{
    connection: ({
        account: {
            name: string;
            currency: string;
            id: string;
        };
    } & {
        userId: string;
        id: string;
        createdAt: Date;
        updatedAt: Date;
        accountId: string;
        provider: string;
        institutionName: string;
        consentStatus: string;
        autoSyncEnabled: boolean;
        syncIntervalHours: number;
        lastSyncedAt: Date | null;
    }) | null;
    importedCount: number;
}>;
export declare function runScheduledSyncs(): Promise<void>;
//# sourceMappingURL=syncService.d.ts.map