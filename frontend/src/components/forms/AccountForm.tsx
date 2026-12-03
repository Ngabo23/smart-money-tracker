import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Account, AccountType } from '../../types';

const schema = z.object({
  name: z.string().min(1, 'Name is required'),
  type: z.nativeEnum(AccountType),
  currency: z.string().min(1),
  color: z.string().min(1),
  balance: z.number().optional(),
});

type FormData = z.infer<typeof schema>;

const currencies = ['USD', 'EUR', 'GBP', 'JPY', 'CAD', 'AUD', 'CHF', 'INR', 'NGN', 'BRL'];

const accountTypes = [
  { value: AccountType.CHECKING, label: 'Checking' },
  { value: AccountType.SAVINGS, label: 'Savings' },
  { value: AccountType.CREDIT_CARD, label: 'Credit Card' },
  { value: AccountType.INVESTMENT, label: 'Investment' },
  { value: AccountType.LOAN, label: 'Loan' },
  { value: AccountType.CASH, label: 'Cash' },
];

interface AccountFormProps {
  defaultValues?: Partial<Account>;
  onSubmit: (data: FormData) => Promise<void>;
  loading?: boolean;
}

export default function AccountForm({ defaultValues, onSubmit, loading }: AccountFormProps) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: defaultValues?.name ?? '',
      type: defaultValues?.type ?? AccountType.CHECKING,
      currency: defaultValues?.currency ?? 'USD',
      color: defaultValues?.color ?? '#6366f1',
      balance: defaultValues?.balance ?? 0,
    },
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Account Name</label>
        <input
          {...register('name')}
          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          placeholder="e.g. Chase Checking"
        />
        {errors.name && <p className="text-xs text-red-500 mt-1">{errors.name.message}</p>}
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Account Type</label>
        <select
          {...register('type')}
          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          {accountTypes.map((t) => (
            <option key={t.value} value={t.value}>{t.label}</option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Currency</label>
        <select
          {...register('currency')}
          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          {currencies.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Color</label>
        <input
          type="color"
          {...register('color')}
          className="w-12 h-9 border border-gray-300 rounded-lg cursor-pointer"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          {defaultValues?.id ? 'Current Balance' : 'Initial Balance'}
        </label>
        <input
          type="number"
          step="0.01"
          {...register('balance', {
            setValueAs: (v) => (v === '' || v === null || v === undefined ? 0 : Number(v)),
          })}
          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          placeholder="0.00"
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full bg-indigo-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 transition-colors"
      >
        {loading ? 'Saving...' : defaultValues?.id ? 'Update Account' : 'Create Account'}
      </button>
    </form>
  );
}
