import { create } from 'zustand';
import { Transaction, TransactionFilter } from '../types';
import * as txApi from '../api/transactions';
import { TransactionPayload } from '../api/transactions';

interface TransactionState {
  transactions: Transaction[];
  total: number;
  totalIncome: number;
  totalExpense: number;
  page: number;
  totalPages: number;
  loading: boolean;
  filters: TransactionFilter;
  fetchTransactions: (filters?: TransactionFilter) => Promise<void>;
  createTransaction: (payload: TransactionPayload) => Promise<Transaction>;
  updateTransaction: (id: string, payload: Partial<TransactionPayload>) => Promise<Transaction>;
  deleteTransaction: (id: string) => Promise<void>;
  setFilters: (filters: Partial<TransactionFilter>) => void;
}

export const useTransactionStore = create<TransactionState>((set, get) => ({
  transactions: [],
  total: 0,
  totalIncome: 0,
  totalExpense: 0,
  page: 1,
  totalPages: 1,
  loading: false,
  filters: { page: 1, limit: 20 },

  fetchTransactions: async (filters) => {
    const mergedFilters = { ...get().filters, ...filters };
    set({ loading: true, filters: mergedFilters });
    try {
      const res = await txApi.getTransactions(mergedFilters);
      set({
        transactions: res.data.transactions,
        total: res.data.total,
        totalIncome: res.data.totalIncome,
        totalExpense: res.data.totalExpense,
        page: res.data.page,
        totalPages: res.data.totalPages,
        loading: false,
      });
    } catch {
      set({ loading: false });
    }
  },

  createTransaction: async (payload) => {
    const res = await txApi.createTransaction(payload);
    const tx = res.data.transaction;
    set({ transactions: [tx, ...get().transactions], total: get().total + 1 });
    return tx;
  },

  updateTransaction: async (id, payload) => {
    const res = await txApi.updateTransaction(id, payload);
    const updated = res.data.transaction;
    set({
      transactions: get().transactions.map((t) => (t.id === id ? updated : t)),
    });
    return updated;
  },

  deleteTransaction: async (id) => {
    await txApi.deleteTransaction(id);
    set({
      transactions: get().transactions.filter((t) => t.id !== id),
      total: Math.max(0, get().total - 1),
    });
  },

  setFilters: (filters) => {
    set({ filters: { ...get().filters, ...filters } });
  },
}));
