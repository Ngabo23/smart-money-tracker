import client from './client';
import { Transaction, TransactionFilter } from '../types';

export interface TransactionPayload {
  accountId: string;
  categoryId?: string | null;
  type: string;
  amount: number;
  description: string;
  merchant?: string | null;
  notes?: string | null;
  tags?: string[];
  date: string;
}

export interface TransactionsResponse {
  transactions: Transaction[];
  total: number;
  totalIncome: number;
  totalExpense: number;
  page: number;
  limit: number;
  totalPages: number;
}

export const getTransactions = (filters?: TransactionFilter) =>
  client.get<TransactionsResponse>('/transactions', { params: filters });

export const createTransaction = (payload: TransactionPayload) =>
  client.post<{ transaction: Transaction }>('/transactions', payload);

export const updateTransaction = (id: string, payload: Partial<TransactionPayload>) =>
  client.put<{ transaction: Transaction }>(`/transactions/${id}`, payload);

export const deleteTransaction = (id: string) =>
  client.delete<{ message: string }>(`/transactions/${id}`);
