import client from './client';
import { Account } from '../types';

export interface AccountPayload {
  name: string;
  type: string;
  currency: string;
  color: string;
  balance?: number;
}

export const getAccounts = () =>
  client.get<{ accounts: Account[]; totalBalance: number }>('/accounts');

export const getAccount = (id: string) =>
  client.get<{ account: Account }>(`/accounts/${id}`);

export const createAccount = (payload: AccountPayload) =>
  client.post<{ account: Account }>('/accounts', payload);

export const updateAccount = (id: string, payload: Partial<AccountPayload>) =>
  client.put<{ account: Account }>(`/accounts/${id}`, payload);

export const deleteAccount = (id: string) =>
  client.delete<{ account: Account; message: string }>(`/accounts/${id}`);
