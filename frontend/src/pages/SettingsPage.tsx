import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, CheckCircle2 } from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import * as categoriesApi from '../api/categories';
import { Category, CategoryType } from '../types';
import Modal from '../components/Modal';

const CURRENCIES = ['USD', 'EUR', 'GBP', 'JPY', 'CAD', 'AUD', 'CHF', 'INR', 'NGN', 'BRL'];
const DATE_FORMATS = ['MMM d, yyyy', 'yyyy-MM-dd', 'dd/MM/yyyy', 'MM/dd/yyyy'];

export default function SettingsPage() {
  const user = useAuthStore((s) => s.user);
  const updateProfile = useAuthStore((s) => s.updateProfile);

  const [name, setName] = useState(user?.name ?? '');
  const [currency, setCurrency] = useState(user?.currency ?? 'USD');
  const [dateFormat, setDateFormat] = useState(user?.dateFormat ?? 'MMM d, yyyy');
  const [savingProfile, setSavingProfile] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');

  const [categories, setCategories] = useState<Category[]>([]);
  const [showCatModal, setShowCatModal] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [catName, setCatName] = useState('');
  const [catType, setCatType] = useState<CategoryType>(CategoryType.EXPENSE);
  const [catColor, setCatColor] = useState('#6366f1');
  const [catIcon, setCatIcon] = useState('🏷️');
  const [savingCat, setSavingCat] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setCurrency(user.currency);
      setDateFormat(user.dateFormat || 'MMM d, yyyy');
    }
  }, [user]);

  const loadCategories = async () => {
    try {
      const res = await categoriesApi.getCategories();
      setCategories(res.data.categories);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadCategories();
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setSavedNotice('');
    try {
      await updateProfile({ name, currency, dateFormat });
      setSavedNotice('Profile and preferences saved.');
    } finally {
      setSavingProfile(false);
    }
  };

  const openNewCategory = () => {
    setEditingCat(null);
    setCatName('');
    setCatType(CategoryType.EXPENSE);
    setCatColor('#6366f1');
    setCatIcon('🏷️');
    setShowCatModal(true);
  };

  const openEditCategory = (cat: Category) => {
    setEditingCat(cat);
    setCatName(cat.name);
    setCatType(cat.type);
    setCatColor(cat.color);
    setCatIcon(cat.icon || '🏷️');
    setShowCatModal(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    setSavingCat(true);
    try {
      const payload = { name: catName.trim(), type: catType, color: catColor, icon: catIcon };
      if (editingCat) {
        await categoriesApi.updateCategory(editingCat.id, payload);
      } else {
        await categoriesApi.createCategory(payload);
      }
      setShowCatModal(false);
      await loadCategories();
    } finally {
      setSavingCat(false);
    }
  };

  const handleDeleteCategory = async (id: string) => {
    await categoriesApi.deleteCategory(id);
    await loadCategories();
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        <p className="text-sm text-gray-500 mt-0.5">Manage your profile, display preferences, and categories</p>
      </div>

      {/* Profile & Preferences */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 space-y-4"
      >
        <h2 className="text-base font-semibold text-gray-900">Profile &amp; Display Preferences</h2>

        {savedNotice && (
          <div className="flex items-center gap-2 px-3 py-2 bg-green-50 border border-green-200 text-green-700 text-sm rounded-lg">
            <CheckCircle2 className="w-4 h-4" />
            {savedNotice}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
            <input
              value={user?.email ?? ''}
              disabled
              className="w-full border border-gray-200 bg-gray-50 text-gray-500 rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Default Currency</label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Date Format</label>
            <select
              value={dateFormat}
              onChange={(e) => setDateFormat(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {DATE_FORMATS.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="submit"
          disabled={savingProfile}
          className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
        >
          {savingProfile ? 'Saving...' : 'Save Preferences'}
        </button>
      </form>

      {/* Categories */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-gray-900">Categories</h2>
            <p className="text-xs text-gray-500">Organize income and expense transactions</p>
          </div>
          <button
            onClick={openNewCategory}
            className="flex items-center gap-1.5 bg-indigo-600 text-white px-3 py-1.5 rounded-lg text-sm font-medium hover:bg-indigo-700"
          >
            <Plus className="w-4 h-4" />
            Add Category
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="flex items-center justify-between border border-gray-200 rounded-xl px-4 py-3"
            >
              <div className="flex items-center gap-3">
                <span
                  className="w-3.5 h-3.5 rounded-full flex-shrink-0"
                  style={{ backgroundColor: cat.color }}
                />
                <div>
                  <p className="text-sm font-medium text-gray-900">
                    {cat.icon ? `${cat.icon} ` : ''}
                    {cat.name}
                  </p>
                  <p className="text-xs text-gray-400">{cat.type}</p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => openEditCategory(cat)}
                  className="p-1.5 text-gray-400 hover:text-indigo-600 rounded hover:bg-indigo-50"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => handleDeleteCategory(cat.id)}
                  className="p-1.5 text-gray-400 hover:text-red-600 rounded hover:bg-red-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {showCatModal && (
        <Modal
          title={editingCat ? 'Edit Category' : 'Add Category'}
          onClose={() => setShowCatModal(false)}
        >
          <form onSubmit={handleSaveCategory} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
              <input
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                required
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                placeholder="e.g. Subscriptions"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
                <select
                  value={catType}
                  onChange={(e) => setCatType(e.target.value as CategoryType)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                >
                  <option value={CategoryType.EXPENSE}>Expense</option>
                  <option value={CategoryType.INCOME}>Income</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Icon (Emoji)</label>
                <input
                  value={catIcon}
                  onChange={(e) => setCatIcon(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Color</label>
              <input
                type="color"
                value={catColor}
                onChange={(e) => setCatColor(e.target.value)}
                className="w-12 h-9 border border-gray-300 rounded-lg cursor-pointer"
              />
            </div>
            <button
              type="submit"
              disabled={savingCat}
              className="w-full bg-indigo-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
            >
              {savingCat ? 'Saving...' : editingCat ? 'Update Category' : 'Create Category'}
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}
