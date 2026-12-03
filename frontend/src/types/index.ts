// ─── Enums ────────────────────────────────────────────────────────────────────

export enum AccountType {
  CHECKING = 'CHECKING',
  SAVINGS = 'SAVINGS',
  CREDIT_CARD = 'CREDIT_CARD',
  INVESTMENT = 'INVESTMENT',
  LOAN = 'LOAN',
  CASH = 'CASH',
}

export enum TransactionType {
  INCOME = 'INCOME',
  EXPENSE = 'EXPENSE',
  TRANSFER = 'TRANSFER',
}

export enum CategoryType {
  INCOME = 'INCOME',
  EXPENSE = 'EXPENSE',
}

// ─── Core Entities ─────────────────────────────────────────────────────────────

export interface User {
  id: string;
  name: string;
  email: string;
  currency: string;
  dateFormat: string;
  createdAt: string;
}

export interface Account {
  id: string;
  userId: string;
  name: string;
  type: AccountType;
  balance: number;
  currency: string;
  color: string;
  isActive?: boolean;
  createdAt: string;
  updatedAt: string;
  _count?: { transactions: number };
}

export interface Category {
  id: string;
  userId: string;
  name: string;
  type: CategoryType;
  color: string;
  icon: string | null;
  _count?: { transactions: number };
}

export interface Transaction {
  id: string;
  userId: string;
  accountId: string;
  account?: Pick<Account, 'id' | 'name' | 'currency'>;
  categoryId: string | null;
  category?: Category | null;
  type: TransactionType;
  amount: number;
  currency?: string;
  description: string;
  merchant: string | null;
  notes: string | null;
  tags: string[];
  importSource?: string | null;
  date: string;
  createdAt: string;
  updatedAt: string;
}

export interface Budget {
  id: string;
  userId: string;
  categoryId: string;
  category?: Category;
  month: number;
  year: number;
  limitAmount: number;
  spentAmount: number;
  remaining?: number;
  percentage?: number;
  status?: 'healthy' | 'warning' | 'exceeded';
  createdAt: string;
  updatedAt: string;
}

export interface ImportLog {
  id: string;
  userId: string;
  source: string;
  fileName: string;
  recordCount: number;
  status: 'PENDING' | 'SUCCESS' | 'FAILED';
  errorMessage: string | null;
  createdAt: string;
}

export type BankApiProvider = 'PLAID' | 'OPEN_BANKING' | 'FINICITY';

export interface BankConnection {
  id: string;
  userId: string;
  accountId: string;
  account?: Pick<Account, 'id' | 'name' | 'currency' | 'type'>;
  provider: BankApiProvider;
  institutionName: string;
  consentStatus: 'AUTHORIZED' | 'REVOKED' | 'EXPIRED';
  autoSyncEnabled: boolean;
  syncIntervalHours: number;
  lastSyncedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

// ─── Filter Types ─────────────────────────────────────────────────────────────

export interface TransactionFilter {
  startDate?: string;
  endDate?: string;
  from?: string;
  to?: string;
  accountId?: string;
  categoryId?: string;
  type?: TransactionType;
  search?: string;
  page?: number;
  limit?: number;
}

// ─── Report Types ─────────────────────────────────────────────────────────────

export interface MonthlySummary {
  month: string;
  monthIndex?: number;
  income: number;
  expense: number;
  net: number;
}

export interface CategoryBreakdown {
  categoryId: string;
  categoryName: string;
  color: string;
  amount: number;
  total: number;
  percentage: number;
  count: number;
}

export interface DailyCashflow {
  date: string;
  income: number;
  expense: number;
  net: number;
  cumulativeNet: number;
}

export interface NetWorthEntry {
  accountType: AccountType;
  total: number;
  accounts: { id: string; name: string; balance: number; currency: string }[];
}

export interface DashboardSummary {
  month: number;
  year: number;
  totalIncome: number;
  totalExpense: number;
  net: number;
  netWorth: number;
  monthIncome: number;
  monthExpense: number;
  savingsRate: number;
  incomeChange?: number;
  expenseChange?: number;
}

// ─── Auth Types ───────────────────────────────────────────────────────────────

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
}

export interface SmsParseResult {
  amount: number;
  type: TransactionType;
  merchant: string;
  date: string;
  description: string;
  confidence: number;
  originalText: string;
  categoryId?: string | null;
}
