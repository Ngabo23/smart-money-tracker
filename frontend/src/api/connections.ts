import client from './client';
import { BankApiProvider, BankConnection } from '../types';

export interface CreateConnectionPayload {
  accountId: string;
  provider: BankApiProvider;
  institutionName: string;
  autoSyncEnabled: boolean;
  syncIntervalHours: number;
}

export const getConnections = () =>
  client.get<{ connections: BankConnection[] }>('/connections');

export const createConnection = (payload: CreateConnectionPayload) =>
  client.post<{ connection: BankConnection }>('/connections', payload);

export const syncConnection = (id: string) =>
  client.post<{ connection: BankConnection; importedCount: number }>(`/connections/${id}/sync`);

export const updateConnection = (
  id: string,
  payload: Partial<Pick<BankConnection, 'consentStatus' | 'autoSyncEnabled' | 'syncIntervalHours'>>
) => client.patch<{ connection: BankConnection }>(`/connections/${id}`, payload);

export const deleteConnection = (id: string) =>
  client.delete<{ message: string }>(`/connections/${id}`);
