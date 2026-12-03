import { Account, AccountType } from '../types';
import { Pencil, Trash2 } from 'lucide-react';

interface AccountCardProps {
  account: Account;
  onEdit: (account: Account) => void;
  onDelete: (account: Account) => void;
}

function formatCurrency(amount: number, currency = 'USD') {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount);
}

const typeLabels: Record<AccountType, string> = {
  [AccountType.CHECKING]: 'Checking',
  [AccountType.SAVINGS]: 'Savings',
  [AccountType.CREDIT_CARD]: 'Credit Card',
  [AccountType.INVESTMENT]: 'Investment',
  [AccountType.LOAN]: 'Loan',
  [AccountType.CASH]: 'Cash',
};

const typeBadgeColors: Record<AccountType, string> = {
  [AccountType.CHECKING]: 'bg-blue-100 text-blue-700',
  [AccountType.SAVINGS]: 'bg-green-100 text-green-700',
  [AccountType.CREDIT_CARD]: 'bg-orange-100 text-orange-700',
  [AccountType.INVESTMENT]: 'bg-violet-100 text-violet-700',
  [AccountType.LOAN]: 'bg-red-100 text-red-700',
  [AccountType.CASH]: 'bg-gray-100 text-gray-700',
};

export default function AccountCard({ account, onEdit, onDelete }: AccountCardProps) {
  const isNegative = account.balance < 0;

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 flex flex-col gap-4">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-full flex-shrink-0"
            style={{ backgroundColor: account.color || '#6366f1' }}
          />
          <div>
            <p className="font-semibold text-gray-900">{account.name}</p>
            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${typeBadgeColors[account.type]}`}>
              {typeLabels[account.type]}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => onEdit(account)}
            className="p-1.5 text-gray-400 hover:text-indigo-600 rounded hover:bg-indigo-50 transition-colors"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => onDelete(account)}
            className="p-1.5 text-gray-400 hover:text-red-600 rounded hover:bg-red-50 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
      <div>
        <p className="text-xs text-gray-400 mb-0.5">Balance</p>
        <p className={`text-xl font-bold ${isNegative ? 'text-red-600' : 'text-gray-900'}`}>
          {formatCurrency(account.balance, account.currency)}
        </p>
      </div>
    </div>
  );
}
