import { useEffect, useState } from 'react';
import { Plus, PiggyBank, Pencil, Trash2 } from 'lucide-react';
import Modal from '../components/Modal';
import BudgetForm from '../components/forms/BudgetForm';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import * as budgetsApi from '../api/budgets';
import * as categoriesApi from '../api/categories';
import { Budget, Category } from '../types';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function formatCurrency(amount: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
}

export default function BudgetsPage() {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingBudget, setEditingBudget] = useState<Budget | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      const [budgetRes, catRes] = await Promise.all([
        budgetsApi.getBudgetStatus(month, year),
        categoriesApi.getCategories(),
      ]);
      setBudgets(budgetRes.data.budgets);
      setCategories(catRes.data.categories);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month, year]);

  const handleSubmit = async (data: {
    categoryId: string;
    month: number;
    year: number;
    limitAmount: number;
  }) => {
    setSaving(true);
    setError('');
    try {
      if (editingBudget) {
        await budgetsApi.updateBudget(editingBudget.id, { limitAmount: data.limitAmount });
      } else {
        await budgetsApi.createBudget(data);
      }
      setShowModal(false);
      setEditingBudget(null);
      await loadData();
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Could not save budget. A budget for this category and month may already exist.';
      setError(message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    await budgetsApi.deleteBudget(id);
    await loadData();
  };

  const totalLimit = budgets.reduce((s, b) => s + b.limitAmount, 0);
  const totalSpent = budgets.reduce((s, b) => s + b.spentAmount, 0);
  const totalRemaining = totalLimit - totalSpent;
  const years = Array.from({ length: 5 }, (_, i) => now.getFullYear() - 2 + i);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Budgets</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Track monthly spending limits for {MONTHS[month - 1]} {year}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {MONTHS.map((m, idx) => (
              <option key={idx + 1} value={idx + 1}>
                {m}
              </option>
            ))}
          </select>
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          <button
            onClick={() => {
              setEditingBudget(null);
              setError('');
              setShowModal(true);
            }}
            className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Budget
          </button>
        </div>
      </div>

      {/* Overall Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4">
          <p className="text-xs font-medium text-gray-500">Total Budgeted</p>
          <p className="text-xl font-bold text-gray-900 mt-1">{formatCurrency(totalLimit)}</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4">
          <p className="text-xs font-medium text-gray-500">Total Spent</p>
          <p className="text-xl font-bold text-red-600 mt-1">{formatCurrency(totalSpent)}</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4">
          <p className="text-xs font-medium text-gray-500">Remaining</p>
          <p
            className={`text-xl font-bold mt-1 ${
              totalRemaining >= 0 ? 'text-green-600' : 'text-red-600'
            }`}
          >
            {formatCurrency(totalRemaining)}
          </p>
        </div>
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : budgets.length === 0 ? (
        <EmptyState
          icon={<PiggyBank className="w-12 h-12" />}
          title="No budgets for this month"
          description="Set category spending limits to monitor your monthly expenses."
          action={{
            label: 'Create Budget',
            onClick: () => {
              setEditingBudget(null);
              setError('');
              setShowModal(true);
            },
          }}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {budgets.map((budget) => {
            const pct = budget.percentage ?? (budget.limitAmount > 0 ? (budget.spentAmount / budget.limitAmount) * 100 : 0);
            const cappedPct = Math.min(100, Math.max(0, pct));
            const barColor =
              pct >= 100 ? 'bg-red-500' : pct >= 80 ? 'bg-amber-500' : 'bg-green-500';
            const remaining = budget.remaining ?? budget.limitAmount - budget.spentAmount;

            return (
              <div
                key={budget.id}
                className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4"
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-3.5 h-3.5 rounded-full flex-shrink-0"
                      style={{ backgroundColor: budget.category?.color || '#6366f1' }}
                    />
                    <div>
                      <p className="font-semibold text-gray-900">
                        {budget.category?.icon ? `${budget.category.icon} ` : ''}
                        {budget.category?.name ?? 'Category'}
                      </p>
                      <p className="text-xs text-gray-400">
                        {MONTHS[budget.month - 1]} {budget.year}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => {
                        setEditingBudget(budget);
                        setError('');
                        setShowModal(true);
                      }}
                      className="p-1.5 text-gray-400 hover:text-indigo-600 rounded hover:bg-indigo-50"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(budget.id)}
                      className="p-1.5 text-gray-400 hover:text-red-600 rounded hover:bg-red-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-gray-600">
                      {formatCurrency(budget.spentAmount)} spent
                    </span>
                    <span className="font-medium text-gray-800">
                      {formatCurrency(budget.limitAmount)} limit
                    </span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-2.5 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${barColor}`}
                      style={{ width: `${cappedPct}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs pt-1 border-t border-gray-100">
                  <span
                    className={`font-semibold ${
                      remaining >= 0 ? 'text-green-600' : 'text-red-600'
                    }`}
                  >
                    {remaining >= 0
                      ? `${formatCurrency(remaining)} left`
                      : `${formatCurrency(Math.abs(remaining))} over`}
                  </span>
                  <span className="text-gray-500 font-medium">{pct.toFixed(1)}%</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showModal && (
        <Modal
          title={editingBudget ? 'Edit Budget' : 'Create Budget'}
          onClose={() => {
            setShowModal(false);
            setEditingBudget(null);
          }}
        >
          {error && (
            <div className="mb-4 px-3 py-2 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg">
              {error}
            </div>
          )}
          <BudgetForm
            defaultValues={editingBudget ?? undefined}
            categories={categories}
            currentMonth={month}
            currentYear={year}
            onSubmit={handleSubmit}
            loading={saving}
          />
        </Modal>
      )}
    </div>
  );
}
