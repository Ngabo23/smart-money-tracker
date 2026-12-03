import { useEffect, useState } from 'react';
import { Plus, CreditCard } from 'lucide-react';
import AccountCard from '../components/AccountCard';
import Modal from '../components/Modal';
import AccountForm from '../components/forms/AccountForm';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import { useAccountStore } from '../store/accountStore';
import { Account } from '../types';

export default function AccountsPage() {
  const { accounts, loading, fetchAccounts, createAccount, updateAccount, deleteAccount } = useAccountStore();
  const [showModal, setShowModal] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [deletingAccount, setDeletingAccount] = useState<Account | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchAccounts();
  }, [fetchAccounts]);

  const handleSubmit = async (data: {
    name: string;
    type: string;
    currency: string;
    color: string;
    balance?: number;
  }) => {
    setSaving(true);
    try {
      if (editingAccount) {
        await updateAccount(editingAccount.id, data);
      } else {
        await createAccount(data);
      }
      setShowModal(false);
      setEditingAccount(null);
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (account: Account) => {
    setEditingAccount(account);
    setShowModal(true);
  };

  const handleDelete = async () => {
    if (!deletingAccount) return;
    await deleteAccount(deletingAccount.id);
    setDeletingAccount(null);
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setEditingAccount(null);
  };

  if (loading && accounts.length === 0) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Accounts</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {accounts.length} account{accounts.length !== 1 ? 's' : ''}
          </p>
        </div>
        <button
          onClick={() => {
            setEditingAccount(null);
            setShowModal(true);
          }}
          className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Account
        </button>
      </div>

      {accounts.length === 0 ? (
        <EmptyState
          icon={<CreditCard className="w-12 h-12" />}
          title="No accounts yet"
          description="Add your first bank account, credit card, or savings account to get started."
          action={{ label: 'Add Account', onClick: () => setShowModal(true) }}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {accounts.map((account) => (
            <AccountCard
              key={account.id}
              account={account}
              onEdit={handleEdit}
              onDelete={setDeletingAccount}
            />
          ))}
        </div>
      )}

      {showModal && (
        <Modal
          title={editingAccount ? 'Edit Account' : 'Add Account'}
          onClose={handleCloseModal}
        >
          <AccountForm
            defaultValues={editingAccount ?? undefined}
            onSubmit={handleSubmit}
            loading={saving}
          />
        </Modal>
      )}

      {deletingAccount && (
        <Modal title="Delete Account" onClose={() => setDeletingAccount(null)}>
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              Are you sure you want to delete <strong>{deletingAccount.name}</strong>? This action cannot be undone.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setDeletingAccount(null)}
                className="flex-1 border border-gray-300 py-2 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                className="flex-1 bg-red-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-red-700 transition-colors"
              >
                Delete
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
