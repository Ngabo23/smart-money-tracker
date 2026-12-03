import { Transaction, TransactionType } from '../types';
import { format } from 'date-fns';
import { Pencil, Trash2 } from 'lucide-react';
import CategoryBadge from './CategoryBadge';

interface TransactionRowProps {
  transaction: Transaction;
  selected?: boolean;
  onSelect?: (id: string) => void;
  onEdit?: (tx: Transaction) => void;
  onDelete?: (tx: Transaction) => void;
}

function formatCurrency(amount: number, currency = 'USD') {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount);
}

export default function TransactionRow({
  transaction,
  selected,
  onSelect,
  onEdit,
  onDelete,
}: TransactionRowProps) {
  const isIncome = transaction.type === TransactionType.INCOME;
  const isExpense = transaction.type === TransactionType.EXPENSE;
  const currency = transaction.account?.currency || transaction.currency || 'USD';

  return (
    <div className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50 border-b border-gray-100 last:border-b-0 group">
      {onSelect && (
        <input
          type="checkbox"
          checked={selected}
          onChange={() => onSelect(transaction.id)}
          className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
        />
      )}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm font-medium text-gray-900 truncate">
            {transaction.merchant || transaction.description}
          </span>
          {transaction.category && (
            <CategoryBadge
              name={transaction.category.name}
              color={transaction.category.color}
            />
          )}
          {transaction.importSource && transaction.importSource !== 'MANUAL' && (
            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-600">
              {transaction.importSource}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 mt-0.5">
          <span className="text-xs text-gray-400">
            {format(new Date(transaction.date), 'MMM d, yyyy')}
          </span>
          {transaction.account && (
            <span className="text-xs text-gray-400">· {transaction.account.name}</span>
          )}
          {transaction.merchant && transaction.description && transaction.merchant !== transaction.description && (
            <span className="text-xs text-gray-400 truncate">· {transaction.description}</span>
          )}
        </div>
      </div>

      <span
        className={`text-sm font-semibold flex-shrink-0 ${
          isIncome ? 'text-green-600' : isExpense ? 'text-red-500' : 'text-indigo-600'
        }`}
      >
        {isIncome ? '+' : isExpense ? '-' : ''}
        {formatCurrency(transaction.amount, currency)}
      </span>

      {(onEdit || onDelete) && (
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          {onEdit && (
            <button
              onClick={() => onEdit(transaction)}
              className="p-1 text-gray-400 hover:text-indigo-600 rounded hover:bg-indigo-50"
              title="Edit"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
          )}
          {onDelete && (
            <button
              onClick={() => onDelete(transaction)}
              className="p-1 text-gray-400 hover:text-red-600 rounded hover:bg-red-50"
              title="Delete"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
