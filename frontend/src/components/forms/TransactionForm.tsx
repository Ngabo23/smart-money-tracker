import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Account, Category, Transaction, TransactionType } from '../../types';
import { format } from 'date-fns';

const schema = z.object({
  date: z.string().min(1, 'Date is required'),
  amount: z.number({ invalid_type_error: 'Amount must be a number' }).positive('Amount must be positive'),
  type: z.nativeEnum(TransactionType),
  accountId: z.string().min(1, 'Account is required'),
  categoryId: z.string().optional().nullable(),
  description: z.string().min(1, 'Description is required'),
  merchant: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  tags: z.string().optional(),
});

type FormData = z.infer<typeof schema>;

interface TransactionFormProps {
  defaultValues?: Partial<Transaction>;
  accounts: Account[];
  categories: Category[];
  onSubmit: (data: Omit<FormData, 'tags'> & { tags: string[] }) => Promise<void>;
  loading?: boolean;
}

export default function TransactionForm({ defaultValues, accounts, categories, onSubmit, loading }: TransactionFormProps) {
  const {
    register,
    handleSubmit,
    control,
    watch,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      date: defaultValues?.date ? format(new Date(defaultValues.date), 'yyyy-MM-dd') : format(new Date(), 'yyyy-MM-dd'),
      amount: defaultValues?.amount,
      type: defaultValues?.type ?? TransactionType.EXPENSE,
      accountId: defaultValues?.accountId ?? '',
      categoryId: defaultValues?.categoryId ?? null,
      description: defaultValues?.description ?? '',
      merchant: defaultValues?.merchant ?? '',
      notes: defaultValues?.notes ?? '',
      tags: defaultValues?.tags?.join(', ') ?? '',
    },
  });

  const selectedType = watch('type');
  const filteredCategories = categories.filter((c) =>
    selectedType === TransactionType.INCOME ? c.type === 'INCOME' : c.type === 'EXPENSE'
  );

  const handleFormSubmit = async (data: FormData) => {
    const tags = data.tags ? data.tags.split(',').map((t) => t.trim()).filter(Boolean) : [];
    await onSubmit({ ...data, tags });
  };

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Date</label>
          <input
            type="date"
            {...register('date')}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          {errors.date && <p className="text-xs text-red-500 mt-1">{errors.date.message}</p>}
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Amount</label>
          <input
            type="number"
            step="0.01"
            {...register('amount', { valueAsNumber: true })}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            placeholder="0.00"
          />
          {errors.amount && <p className="text-xs text-red-500 mt-1">{errors.amount.message}</p>}
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
        <Controller
          control={control}
          name="type"
          render={({ field }) => (
            <div className="flex gap-2">
              {[TransactionType.EXPENSE, TransactionType.INCOME, TransactionType.TRANSFER].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => field.onChange(t)}
                  className={`flex-1 py-2 text-xs font-medium rounded-lg border transition-colors ${
                    field.value === t
                      ? t === TransactionType.INCOME
                        ? 'bg-green-100 border-green-400 text-green-700'
                        : t === TransactionType.EXPENSE
                        ? 'bg-red-100 border-red-400 text-red-700'
                        : 'bg-indigo-100 border-indigo-400 text-indigo-700'
                      : 'border-gray-200 text-gray-500 hover:bg-gray-50'
                  }`}
                >
                  {t.charAt(0) + t.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
          )}
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Account</label>
        <select
          {...register('accountId')}
          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <option value="">Select account</option>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>{a.name}</option>
          ))}
        </select>
        {errors.accountId && <p className="text-xs text-red-500 mt-1">{errors.accountId.message}</p>}
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
        <select
          {...register('categoryId')}
          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <option value="">No category</option>
          {filteredCategories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
        <input
          {...register('description')}
          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          placeholder="Transaction description"
        />
        {errors.description && <p className="text-xs text-red-500 mt-1">{errors.description.message}</p>}
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Merchant</label>
        <input
          {...register('merchant')}
          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          placeholder="e.g. Amazon, Starbucks"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
        <textarea
          {...register('notes')}
          rows={2}
          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
          placeholder="Optional notes..."
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Tags (comma-separated)</label>
        <input
          {...register('tags')}
          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          placeholder="e.g. food, travel, work"
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full bg-indigo-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 transition-colors"
      >
        {loading ? 'Saving...' : defaultValues?.id ? 'Update Transaction' : 'Add Transaction'}
      </button>
    </form>
  );
}
