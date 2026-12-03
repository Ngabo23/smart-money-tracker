import { useEffect, useState } from 'react';
import { DollarSign, TrendingUp, TrendingDown, Percent } from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
} from 'recharts';
import StatCard from '../components/StatCard';
import TransactionRow from '../components/TransactionRow';
import LoadingSpinner from '../components/LoadingSpinner';
import { useAccountStore } from '../store/accountStore';
import { useTransactionStore } from '../store/transactionStore';
import * as reportsApi from '../api/reports';
import { CategoryBreakdown, DashboardSummary, MonthlySummary } from '../types';
import { format } from 'date-fns';

function formatCurrency(amount: number) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount);
}

const COLORS = ['#6366f1', '#8b5cf6', '#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#14b8a6'];

export default function DashboardPage() {
  const { accounts, fetchAccounts } = useAccountStore();
  const { transactions, fetchTransactions } = useTransactionStore();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [categoryBreakdown, setCategoryBreakdown] = useState<CategoryBreakdown[]>([]);
  const [monthlySummaries, setMonthlySummaries] = useState<MonthlySummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const now = new Date();
    const load = async () => {
      setLoading(true);
      try {
        await Promise.all([
          fetchAccounts(),
          fetchTransactions({ limit: 10, page: 1 }),
        ]);
        const [summaryRes, catRes, monthlyRes] = await Promise.all([
          reportsApi.getSummary(),
          reportsApi.getCategoryBreakdown({
            from: format(new Date(now.getFullYear(), now.getMonth(), 1), 'yyyy-MM-dd'),
            to: format(new Date(now.getFullYear(), now.getMonth() + 1, 0), 'yyyy-MM-dd'),
            type: 'EXPENSE',
          }),
          reportsApi.getRecentCashflow({ months: 6 }),
        ]);
        setSummary(summaryRes.data);
        setCategoryBreakdown(catRes.data.categories);
        setMonthlySummaries(monthlyRes.data.monthly);
      } catch {
        // fail silently, show empty state
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [fetchAccounts, fetchTransactions]);

  if (loading) return <LoadingSpinner />;

  const totalBalance = accounts.reduce((sum, a) => sum + a.balance, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-sm text-gray-500 mt-0.5">Your centralized financial overview</p>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          icon={<DollarSign className="w-5 h-5" />}
          title="Net Worth"
          value={formatCurrency(summary?.netWorth ?? totalBalance)}
          colorClass="text-indigo-600"
        />
        <StatCard
          icon={<TrendingUp className="w-5 h-5" />}
          title="This Month Income"
          value={formatCurrency(summary?.monthIncome ?? 0)}
          change={summary?.incomeChange}
          colorClass="text-green-600"
        />
        <StatCard
          icon={<TrendingDown className="w-5 h-5" />}
          title="This Month Expenses"
          value={formatCurrency(summary?.monthExpense ?? 0)}
          change={summary?.expenseChange}
          colorClass="text-red-500"
        />
        <StatCard
          icon={<Percent className="w-5 h-5" />}
          title="Savings Rate"
          value={`${(summary?.savingsRate ?? 0).toFixed(1)}%`}
          colorClass="text-violet-600"
          subtitle="of monthly income saved"
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <h2 className="text-base font-semibold text-gray-900 mb-4">Income vs Expenses (Last 6 Months)</h2>
          {monthlySummaries.some((m) => m.income > 0 || m.expense > 0) ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={monthlySummaries} barSize={18}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                <Tooltip formatter={(v) => formatCurrency(Number(v))} />
                <Legend />
                <Bar dataKey="income" name="Income" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expense" name="Expense" fill="#ef4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-56 flex items-center justify-center text-sm text-gray-400">No data yet</div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <h2 className="text-base font-semibold text-gray-900 mb-4">Spending by Category</h2>
          {categoryBreakdown.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie
                  data={categoryBreakdown}
                  dataKey="amount"
                  nameKey="categoryName"
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={90}
                  paddingAngle={3}
                >
                  {categoryBreakdown.map((entry, index) => (
                    <Cell key={entry.categoryId} fill={entry.color || COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v) => formatCurrency(Number(v))} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-56 flex items-center justify-center text-sm text-gray-400">No data yet</div>
          )}
        </div>
      </div>

      {/* Bottom Row */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <h2 className="text-base font-semibold text-gray-900 mb-4">Account Balances</h2>
          {accounts.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-8">No accounts added yet.</p>
          ) : (
            <div className="space-y-3">
              {accounts.map((account) => (
                <div key={account.id} className="flex items-center gap-3">
                  <div
                    className="w-3 h-3 rounded-full flex-shrink-0"
                    style={{ backgroundColor: account.color || '#6366f1' }}
                  />
                  <span className="flex-1 text-sm text-gray-700">{account.name}</span>
                  <span
                    className={`text-sm font-semibold ${
                      account.balance < 0 ? 'text-red-500' : 'text-gray-900'
                    }`}
                  >
                    {formatCurrency(account.balance)}
                  </span>
                </div>
              ))}
              <div className="border-t border-gray-100 pt-3 flex justify-between">
                <span className="text-sm font-medium text-gray-500">Total</span>
                <span className="text-sm font-bold text-indigo-700">{formatCurrency(totalBalance)}</span>
              </div>
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-gray-200 shadow-sm">
          <div className="px-5 py-4 border-b border-gray-100">
            <h2 className="text-base font-semibold text-gray-900">Recent Transactions</h2>
          </div>
          {transactions.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-8">No transactions yet.</p>
          ) : (
            <div>
              {transactions.slice(0, 10).map((tx) => (
                <TransactionRow key={tx.id} transaction={tx} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
