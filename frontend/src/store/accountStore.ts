import { create } from 'zustand';
import { Account } from '../types';
import * as accountsApi from '../api/accounts';
import { AccountPayload } from '../api/accounts';

interface AccountState {
  accounts: Account[];
  totalBalance: number;
  loading: boolean;
  fetchAccounts: () => Promise<void>;
  createAccount: (payload: AccountPayload) => Promise<Account>;
  updateAccount: (id: string, payload: Partial<AccountPayload>) => Promise<Account>;
  deleteAccount: (id: string) => Promise<void>;
}

export const useAccountStore = create<AccountState>((set, get) => ({
  accounts: [],
  totalBalance: 0,
  loading: false,

  fetchAccounts: async () => {
    set({ loading: true });
    try {
      const res = await accountsApi.getAccounts();
      set({
        accounts: res.data.accounts,
        totalBalance: res.data.totalBalance,
        loading: false,
      });
    } catch {
      set({ loading: false });
    }
  },

  createAccount: async (payload) => {
    const res = await accountsApi.createAccount(payload);
    const account = res.data.account;
    const nextAccounts = [...get().accounts, account];
    set({
      accounts: nextAccounts,
      totalBalance: nextAccounts.reduce((s, a) => s + a.balance, 0),
    });
    return account;
  },

  updateAccount: async (id, payload) => {
    const res = await accountsApi.updateAccount(id, payload);
    const updated = res.data.account;
    const nextAccounts = get().accounts.map((a) => (a.id === id ? updated : a));
    set({
      accounts: nextAccounts,
      totalBalance: nextAccounts.reduce((s, a) => s + a.balance, 0),
    });
    return updated;
  },

  deleteAccount: async (id) => {
    await accountsApi.deleteAccount(id);
    const nextAccounts = get().accounts.filter((a) => a.id !== id);
    set({
      accounts: nextAccounts,
      totalBalance: nextAccounts.reduce((s, a) => s + a.balance, 0),
    });
  },
}));
