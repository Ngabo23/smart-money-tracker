import { useTransactionStore } from '../store/transactionStore';

export function useTransactions() {
  return useTransactionStore();
}
