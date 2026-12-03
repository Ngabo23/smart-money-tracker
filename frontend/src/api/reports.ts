import client from './client';
import {
  MonthlySummary,
  CategoryBreakdown,
  DailyCashflow,
  NetWorthEntry,
  DashboardSummary,
} from '../types';

export const getSummary = (params?: { year?: number; month?: number }) =>
  client.get<DashboardSummary>('/reports/summary', { params });

export const getCashflow = (params: { from: string; to: string }) =>
  client.get<{ cashflow: DailyCashflow[]; from: string; to: string }>('/reports/cashflow', {
    params,
  });

export const getCategoryBreakdown = (params: { from: string; to: string; type?: string }) =>
  client.get<{ categories: CategoryBreakdown[]; total: number }>('/reports/categories', {
    params,
  });

export const getNetWorth = () =>
  client.get<{ entries: NetWorthEntry[]; netWorth: number; accountCount: number }>(
    '/reports/networth'
  );

export const getMonthlySummaries = (params: { year: number }) =>
  client.get<{ monthly: MonthlySummary[]; year: number }>('/reports/monthly', { params });

export const getRecentCashflow = (params: { months?: number }) =>
  client.get<{ monthly: MonthlySummary[] }>('/reports/cashflow/monthly', { params });
