import client from './client';
import { Budget } from '../types';

export interface BudgetPayload {
  categoryId: string;
  month: number;
  year: number;
  limitAmount: number;
}

export const getBudgets = (month: number, year: number) =>
  client.get<{ budgets: Budget[]; month: number; year: number }>('/budgets', {
    params: { month, year },
  });

export const getBudgetStatus = (month: number, year: number) =>
  client.get<{ budgets: Budget[]; month: number; year: number }>('/budgets/status', {
    params: { month, year },
  });

export const createBudget = (payload: BudgetPayload) =>
  client.post<{ budget: Budget }>('/budgets', payload);

export const updateBudget = (id: string, payload: Partial<BudgetPayload>) =>
  client.put<{ budget: Budget }>(`/budgets/${id}`, payload);

export const deleteBudget = (id: string) =>
  client.delete<{ message: string }>(`/budgets/${id}`);
