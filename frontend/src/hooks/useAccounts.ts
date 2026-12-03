import { useAccountStore } from '../store/accountStore';

export function useAccounts() {
  return useAccountStore();
}
