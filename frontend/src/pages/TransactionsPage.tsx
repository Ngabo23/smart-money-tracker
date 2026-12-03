import { useEffect, useState } from 'react';
import { Plus, Search, ArrowLeftRight, Trash2 } from 'lucide-react';
import TransactionRow from '../components/TransactionRow';
import Modal from '../components/Modal';
import TransactionForm from '../components/forms/TransactionForm';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import { useAccountStore } from '../store/accountStore';
import { useTransactionStore } from '../store/transactionStore';
import { TransactionType, Category, Transaction } from '../types';
import * as categoriesApi from '../api/categories';
import { TransactionPayload } from '../api/transactions';

function formatCurrency(amount: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
}

export default function TransactionsPage() {
  const { accounts, fetchAccounts } = useAccountStore();
  const {
    transactions,
    total,
    totalIncome,
    totalExpense,
    page,
    totalPages,
    loading,
    fetchTransactions,
    createTransaction,
    updateTransaction,
    deleteTransaction,
    setFilters,
  } = useTransactionStore();
  const [categories, setCategories] = useState<Category[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [saving, setSaving] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState('');

  useEffect(() => {
    fetchAccounts();
    fetchTransactions({ page: 1 });
    categoriesApi
      .getCategories()
      .then((r) => setCategories(r.data.categories))
      .catch(() => {});
  }, [fetchAccounts, fetchTransactions]);

  const handleFilter = (key: string, value: string) => {
    const update = { [key]: value || undefined, page: 1 };
    setFilters(update);
    fetchTransactions(update);
  };

  const handleSearch = (value: string) => {
    setSearch(value);
    setFilters({ search: value || undefined, page: 1 });
    fetchTransactions({ search: value || undefined, page: 1 });
  };

  const handleSubmit = async (data: TransactionPayload) => {
    setSaving(true);
    try {
      if (editingTx) {
        await updateTransaction(editingTx.id, data);
      } else {
        await createTransaction(data);
      }
      setShowModal(false);
      setEditingTx(null);
      await Promise.all([fetchTransactions({ page: 1 }), fetchAccounts()]);
    } finally {
      setSaving(false);
    }
  };

  const handleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleBulkDelete = async () => {
    await Promise.all([...selected].map((id) => deleteTransaction(id)));
    setSelected(new Set());
    fetchAccounts();
  };

  const handleDeleteSingle = async (tx: Transaction) => {
    await deleteTransaction(tx.id);
    fetchAccounts();
  };

  const handlePageChange = (newPage: number) => {
    fetchTransactions({ page: newPage });
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Transactions</h1>
          <p className="text-sm text-gray-500 mt-0.5">{total} total transactions</p>
        </div>
        <button
          onClick={() => {
            setEditingTx(null);
            setShowModal(true);
          }}
          className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Transaction
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-6 gap-3">
        <div className="relative xl:col-span-2">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
            placeholder="Search description or merchant..."
            className="w-full border border-gray-300 rounded-lg pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <input
          type="date"
          onChange={(e) => handleFilter('from', e.target.value)}
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          aria-label="Start date"
        />
        <input
          type="date"
          onChange={(e) => handleFilter('to', e.target.value)}
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          aria-label="End date"
        />
        <select
          onChange={(e) => handleFilter('type', e.target.value)}
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <option value="">All types</option>
          <option value={TransactionType.INCOME}>Income</option>
          <option value={TransactionType.EXPENSE}>Expense</option>
          <option value={TransactionType.TRANSFER}>Transfer</option>
        </select>
        <select
          onChange={(e) => handleFilter('accountId', e.target.value)}
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <option value="">All accounts</option>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
        <select
          onChange={(e) => handleFilter('categoryId', e.target.value)}
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 sm:col-span-2 xl:col-span-2"
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {/* Summary row */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-green-50 border border-green-100 rounded-xl p-3 text-center">
          <p className="text-xs text-green-600 font-medium">Income</p>
          <p className="text-base font-bold text-green-700">{formatCurrency(totalIncome)}</p>
        </div>
        <div className="bg-red-50 border border-red-100 rounded-xl p-3 text-center">
          <p className="text-xs text-red-600 font-medium">Expenses</p>
          <p className="text-base font-bold text-red-600">{formatCurrency(totalExpense)}</p>
        </div>
        <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-3 text-center">
          <p className="text-xs text-indigo-600 font-medium">Net</p>
          <p
            className={`text-base font-bold ${
              totalIncome - totalExpense >= 0 ? 'text-indigo-700' : 'text-red-600'
            }`}
          >
            {formatCurrency(totalIncome - totalExpense)}
          </p>
        </div>
      </div>

      {/* Bulk actions */}
      {selected.size > 0 && (
        <div className="flex items-center gap-3 bg-indigo-50 border border-indigo-200 rounded-xl px-4 py-3">
          <span className="text-sm text-indigo-700 font-medium">{selected.size} selected</span>
          <button
            onClick={handleBulkDelete}
            className="flex items-center gap-1.5 text-sm text-red-600 font-medium hover:text-red-700"
          >
            <Trash2 className="w-4 h-4" /> Delete selected
          </button>
        </div>
      )}

      {/* Transactions list */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        {loading ? (
          <LoadingSpinner />
        ) : transactions.length === 0 ? (
          <EmptyState
            icon={<ArrowLeftRight className="w-12 h-12" />}
            title="No transactions found"
            description="Try adjusting your filters or add your first transaction."
            action={{ label: 'Add Transaction', onClick: () => setShowModal(true) }}
          />
        ) : (
          <div>
            {transactions.map((tx) => (
              <TransactionRow
                key={tx.id}
                transaction={tx}
                selected={selected.has(tx.id)}
                onSelect={handleSelect}
                onEdit={(item) => {
                  setEditingTx(item);
                  setShowModal(true);
                }}
                onDelete={handleDeleteSingle}
              />
            ))}
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button
            disabled={page <= 1}
            onClick={() => handlePageChange(page - 1)}
            className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg disabled:opacity-40 hover:bg-gray-50"
          >
            Previous
          </button>
          <span className="text-sm text-gray-600">
            {page} / {totalPages}
          </span>
          <button
            disabled={page >= totalPages}
            onClick={() => handlePageChange(page + 1)}
            className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg disabled:opacity-40 hover:bg-gray-50"
          >
            Next
          </button>
        </div>
      )}

      {showModal && (
        <Modal
          title={editingTx ? 'Edit Transaction' : 'Add Transaction'}
          onClose={() => {
            setShowModal(false);
            setEditingTx(null);
          }}
        >
          <TransactionForm
            defaultValues={editingTx ?? undefined}
            accounts={accounts}
            categories={categories}
            onSubmit={handleSubmit}
            loading={saving}
          />
        </Modal>
      )}
    </div>
  );
}
