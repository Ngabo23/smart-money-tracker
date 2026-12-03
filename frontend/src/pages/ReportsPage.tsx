import { useEffect, useState } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  AreaChart, Area, Legend, Cell,
} from 'recharts';
import { format, startOfYear, endOfYear } from 'date-fns';
import LoadingSpinner from '../components/LoadingSpinner';
import * as reportsApi from '../api/reports';
import { MonthlySummary, CategoryBreakdown, DailyCashflow, NetWorthEntry } from '../types';

type Tab = 'summary' | 'cashflow' | 'categories' | 'networth';

function formatCurrency(v: number) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(v);
}

export default function ReportsPage() {
  const [tab, setTab] = useState<Tab>('summary');
  const [loading, setLoading] = useState(false);
  const [monthlySummaries, setMonthlySummaries] = useState<MonthlySummary[]>([]);
  const [cashflow, setCashflow] = useState<DailyCashflow[]>([]);
  const [categories, setCategories] = useState<CategoryBreakdown[]>([]);
  const [netWorthEntries, setNetWorthEntries] = useState<NetWorthEntry[]>([]);
  const [netWorthTotal, setNetWorthTotal] = useState(0);

  const year = new Date().getFullYear();

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const from = format(startOfYear(new Date()), 'yyyy-MM-dd');
        const to = format(endOfYear(new Date()), 'yyyy-MM-dd');
        const [monthly, cf, cats, nw] = await Promise.all([
          reportsApi.getMonthlySummaries({ year }),
          reportsApi.getCashflow({ from, to }),
          reportsApi.getCategoryBreakdown({ from, to, type: 'EXPENSE' }),
          reportsApi.getNetWorth(),
        ]);
        setMonthlySummaries(monthly.data.monthly);
        setCashflow(cf.data.cashflow);
        setCategories(cats.data.categories);
        setNetWorthEntries(nw.data.entries);
        setNetWorthTotal(nw.data.netWorth);
      } catch {
        // fail silently
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [year]);

  const tabs: { key: Tab; label: string }[] = [
    { key: 'summary', label: 'Summary' },
    { key: 'cashflow', label: 'Cash Flow' },
    { key: 'categories', label: 'Categories' },
    { key: 'networth', label: 'Net Worth' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Reports</h1>
        <p className="text-sm text-gray-500 mt-0.5">Financial analytics for {year}</p>
      </div>

      <div className="flex gap-1 bg-gray-100 rounded-lg p-1 w-fit">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
              tab === t.key ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : (
        <>
          {tab === 'summary' && (
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200">
                    <th className="px-5 py-3 text-left font-semibold text-gray-700">Month</th>
                    <th className="px-5 py-3 text-right font-semibold text-gray-700">Income</th>
                    <th className="px-5 py-3 text-right font-semibold text-gray-700">Expenses</th>
                    <th className="px-5 py-3 text-right font-semibold text-gray-700">Net</th>
                  </tr>
                </thead>
                <tbody>
                  {monthlySummaries.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="text-center py-10 text-gray-400">
                        No data available
                      </td>
                    </tr>
                  ) : (
                    monthlySummaries.map((row, i) => (
                      <tr key={i} className="border-b border-gray-100 hover:bg-gray-50">
                        <td className="px-5 py-3 font-medium text-gray-800">{row.month}</td>
                        <td className="px-5 py-3 text-right text-green-600 font-medium">
                          {formatCurrency(row.income)}
                        </td>
                        <td className="px-5 py-3 text-right text-red-500 font-medium">
                          {formatCurrency(row.expense)}
                        </td>
                        <td
                          className={`px-5 py-3 text-right font-semibold ${
                            row.net >= 0 ? 'text-indigo-700' : 'text-red-500'
                          }`}
                        >
                          {formatCurrency(row.net)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'cashflow' && (
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
              <h2 className="text-base font-semibold text-gray-900 mb-4">Daily Cash Flow</h2>
              {cashflow.length === 0 ? (
                <div className="h-72 flex items-center justify-center text-sm text-gray-400">
                  No data available
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={300}>
                  <AreaChart data={cashflow}>
                    <defs>
                      <linearGradient id="colorIncome" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="colorExpense" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 10 }}
                      tickFormatter={(d) => format(new Date(d), 'MMM d')}
                    />
                    <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                    <Tooltip formatter={(v) => formatCurrency(Number(v))} />
                    <Legend />
                    <Area type="monotone" dataKey="income" name="Income" stroke="#10b981" fill="url(#colorIncome)" />
                    <Area type="monotone" dataKey="expense" name="Expense" stroke="#ef4444" fill="url(#colorExpense)" />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          )}

          {tab === 'categories' && (
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
              <h2 className="text-base font-semibold text-gray-900 mb-4">Spending by Category</h2>
              {categories.length === 0 ? (
                <div className="h-72 flex items-center justify-center text-sm text-gray-400">
                  No data available
                </div>
              ) : (
                <>
                  <ResponsiveContainer width="100%" height={Math.max(300, categories.length * 44)}>
                    <BarChart data={categories} layout="vertical" barSize={16}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" horizontal={false} />
                      <XAxis type="number" tick={{ fontSize: 11 }} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                      <YAxis type="category" dataKey="categoryName" tick={{ fontSize: 11 }} width={110} />
                      <Tooltip formatter={(v) => formatCurrency(Number(v))} />
                      <Bar dataKey="amount" name="Amount" radius={[0, 4, 4, 0]}>
                        {categories.map((entry, index) => (
                          <Cell key={entry.categoryId || index} fill={entry.color || '#6366f1'} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                  <div className="mt-4 space-y-2">
                    {categories.map((cat) => (
                      <div key={cat.categoryId} className="flex items-center gap-3">
                        <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: cat.color }} />
                        <span className="flex-1 text-sm text-gray-700">{cat.categoryName}</span>
                        <span className="text-sm font-semibold text-gray-900">{formatCurrency(cat.amount)}</span>
                        <span className="text-xs text-gray-400 w-12 text-right">{cat.percentage.toFixed(1)}%</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {tab === 'networth' && (
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
              <h2 className="text-base font-semibold text-gray-900 mb-4">Net Worth by Account Type</h2>
              {netWorthEntries.length === 0 ? (
                <div className="h-72 flex items-center justify-center text-sm text-gray-400">
                  No data available
                </div>
              ) : (
                <>
                  <div className="space-y-4 mb-6">
                    {netWorthEntries.map((entry) => (
                      <div key={entry.accountType} className="bg-gray-50 rounded-xl p-4">
                        <div className="flex justify-between mb-3">
                          <span className="font-semibold text-gray-800">{entry.accountType}</span>
                          <span className={`font-bold ${entry.total < 0 ? 'text-red-600' : 'text-indigo-700'}`}>
                            {formatCurrency(entry.total)}
                          </span>
                        </div>
                        <div className="space-y-1">
                          {entry.accounts.map((acc) => (
                            <div key={acc.id} className="flex justify-between text-sm">
                              <span className="text-gray-600">{acc.name}</span>
                              <span className={acc.balance < 0 ? 'text-red-500' : 'text-gray-800'}>
                                {formatCurrency(acc.balance)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="border-t border-gray-200 pt-4 flex justify-between">
                    <span className="font-bold text-gray-900">Total Net Worth</span>
                    <span className="font-bold text-xl text-indigo-700">
                      {formatCurrency(netWorthTotal)}
                    </span>
                  </div>
                </>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
