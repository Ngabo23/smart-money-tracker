import { useEffect, useState } from 'react';
import {
  Upload,
  FileSpreadsheet,
  FileText,
  MessageSquare,
  Link2,
  RefreshCw,
  Trash2,
  History,
  CheckCircle2,
  AlertCircle,
  Plus,
} from 'lucide-react';
import { format } from 'date-fns';
import { useAccountStore } from '../store/accountStore';
import * as importsApi from '../api/imports';
import * as connectionsApi from '../api/connections';
import {
  BankApiProvider,
  BankConnection,
  ImportLog,
  SmsParseResult,
  TransactionType,
} from '../types';

type Tab = 'api' | 'csv' | 'pdf' | 'sms' | 'history';

const SAMPLE_SMS = `Your account has been debited with $64.50 at TRADER JOES on 25-Nov-2026
Credit of $2,850.00 received in your account from ACME CORP SALARY
Debit: $42.00. Merchant: SHELL STATION. Date: 26/11/2026`;

export default function ImportPage() {
  const { accounts, fetchAccounts } = useAccountStore();
  const [tab, setTab] = useState<Tab>('api');
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Authorized API Connections state
  const [connections, setConnections] = useState<BankConnection[]>([]);
  const [provider, setProvider] = useState<BankApiProvider>('PLAID');
  const [institutionName, setInstitutionName] = useState('');
  const [syncIntervalHours, setSyncIntervalHours] = useState(6);
  const [connecting, setConnecting] = useState(false);
  const [syncingId, setSyncingId] = useState<string | null>(null);

  // CSV state
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [csvPreviewRows, setCsvPreviewRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<importsApi.CsvColumnMapping>({
    date: '',
    description: '',
    amount: '',
    type: '',
    merchant: '',
  });
  const [importingCsv, setImportingCsv] = useState(false);

  // PDF state
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [importingPdf, setImportingPdf] = useState(false);

  // SMS state
  const [smsText, setSmsText] = useState('');
  const [parsedSms, setParsedSms] = useState<SmsParseResult[]>([]);
  const [parsingSms, setParsingSms] = useState(false);
  const [confirmingSms, setConfirmingSms] = useState(false);

  // History state
  const [logs, setLogs] = useState<ImportLog[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  useEffect(() => {
    fetchAccounts();
    loadConnections();
    loadHistory();
  }, [fetchAccounts]);

  useEffect(() => {
    if (!selectedAccountId && accounts.length > 0) {
      setSelectedAccountId(accounts[0].id);
    }
  }, [accounts, selectedAccountId]);

  const loadConnections = async () => {
    try {
      const res = await connectionsApi.getConnections();
      setConnections(res.data.connections);
    } catch {
      // ignore
    }
  };

  const loadHistory = async () => {
    setLoadingLogs(true);
    try {
      const res = await importsApi.getImportHistory();
      setLogs(res.data.logs);
    } catch {
      // ignore
    } finally {
      setLoadingLogs(false);
    }
  };

  const handleConnectBank = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAccountId || !institutionName.trim()) {
      setFeedback({ type: 'error', text: 'Select an account and enter an institution name.' });
      return;
    }
    setConnecting(true);
    setFeedback(null);
    try {
      await connectionsApi.createConnection({
        accountId: selectedAccountId,
        provider,
        institutionName: institutionName.trim(),
        autoSyncEnabled: true,
        syncIntervalHours,
      });
      setInstitutionName('');
      await loadConnections();
      setFeedback({ type: 'success', text: 'Bank API connection authorized successfully.' });
    } catch {
      setFeedback({ type: 'error', text: 'Failed to create bank API connection.' });
    } finally {
      setConnecting(false);
    }
  };

  const handleSyncConnection = async (id: string) => {
    setSyncingId(id);
    setFeedback(null);
    try {
      const res = await connectionsApi.syncConnection(id);
      await Promise.all([loadConnections(), loadHistory(), fetchAccounts()]);
      setFeedback({
        type: 'success',
        text: `Synced ${res.data.importedCount} new transaction(s) from ${res.data.connection.institutionName}.`,
      });
    } catch {
      setFeedback({ type: 'error', text: 'Sync failed. Check connection authorization.' });
    } finally {
      setSyncingId(null);
    }
  };

  const handleToggleAutoSync = async (conn: BankConnection) => {
    await connectionsApi.updateConnection(conn.id, { autoSyncEnabled: !conn.autoSyncEnabled });
    await loadConnections();
  };

  const handleDeleteConnection = async (id: string) => {
    await connectionsApi.deleteConnection(id);
    await loadConnections();
  };

  const handleCsvSelect = async (file: File | null) => {
    setCsvFile(file);
    setFeedback(null);
    if (!file) {
      setCsvHeaders([]);
      setCsvPreviewRows([]);
      return;
    }
    const text = await file.text();
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 11);
    if (lines.length === 0) return;

    const splitLine = (line: string) =>
      line.split(',').map((cell) => cell.replace(/^"|"$/g, '').trim());

    const headers = splitLine(lines[0]);
    const rows = lines.slice(1).map(splitLine);
    setCsvHeaders(headers);
    setCsvPreviewRows(rows);

    const findCol = (keys: string[]) =>
      headers.find((h) => keys.some((k) => h.toLowerCase().includes(k))) ?? '';

    setMapping({
      date: findCol(['date']),
      description: findCol(['desc', 'memo', 'detail', 'narration']),
      amount: findCol(['amount', 'sum', 'value']),
      type: findCol(['type']),
      merchant: findCol(['merchant', 'payee', 'vendor']),
    });
  };

  const handleCsvImport = async () => {
    if (!csvFile || !selectedAccountId) {
      setFeedback({ type: 'error', text: 'Please select an account and a CSV file.' });
      return;
    }
    setImportingCsv(true);
    setFeedback(null);
    try {
      const res = await importsApi.importCsv(csvFile, selectedAccountId, mapping);
      setFeedback({ type: 'success', text: res.data.message });
      setCsvFile(null);
      setCsvHeaders([]);
      setCsvPreviewRows([]);
      await Promise.all([loadHistory(), fetchAccounts()]);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'CSV import failed.';
      setFeedback({ type: 'error', text: msg });
    } finally {
      setImportingCsv(false);
    }
  };

  const handlePdfImport = async () => {
    if (!pdfFile || !selectedAccountId) {
      setFeedback({ type: 'error', text: 'Please select an account and a PDF statement.' });
      return;
    }
    setImportingPdf(true);
    setFeedback(null);
    try {
      const res = await importsApi.importPdf(pdfFile, selectedAccountId);
      setFeedback({ type: 'success', text: res.data.message });
      setPdfFile(null);
      await Promise.all([loadHistory(), fetchAccounts()]);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'PDF import failed.';
      setFeedback({ type: 'error', text: msg });
    } finally {
      setImportingPdf(false);
    }
  };

  const handleParseSms = async () => {
    const lines = smsText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) {
      setFeedback({ type: 'error', text: 'Paste at least one SMS message to parse.' });
      return;
    }
    setParsingSms(true);
    setFeedback(null);
    try {
      const res = await importsApi.parseSms(lines);
      setParsedSms(res.data.parsed);
      if (res.data.parsed.length === 0) {
        setFeedback({ type: 'error', text: 'No supported transaction patterns detected.' });
      }
    } catch {
      setFeedback({ type: 'error', text: 'Failed to parse SMS messages.' });
    } finally {
      setParsingSms(false);
    }
  };

  const handleConfirmSms = async () => {
    if (!selectedAccountId || parsedSms.length === 0) return;
    setConfirmingSms(true);
    setFeedback(null);
    try {
      const res = await importsApi.confirmSmsImport(parsedSms, selectedAccountId);
      setFeedback({ type: 'success', text: res.data.message });
      setParsedSms([]);
      setSmsText('');
      await Promise.all([loadHistory(), fetchAccounts()]);
    } catch {
      setFeedback({ type: 'error', text: 'Failed to save parsed SMS transactions.' });
    } finally {
      setConfirmingSms(false);
    }
  };

  const updateSmsRow = (idx: number, patch: Partial<SmsParseResult>) => {
    setParsedSms((prev) => prev.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
  };

  const tabs: { key: Tab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { key: 'api', label: 'Bank APIs', icon: Link2 },
    { key: 'csv', label: 'CSV Import', icon: FileSpreadsheet },
    { key: 'pdf', label: 'PDF Statement', icon: FileText },
    { key: 'sms', label: 'SMS Alerts', icon: MessageSquare },
    { key: 'history', label: 'History', icon: History },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Import &amp; Data Collection</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Connect authorized financial APIs, parse SMS alerts, or import CSV/PDF statements
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs font-medium text-gray-500">Target Account:</label>
          <select
            value={selectedAccountId}
            onChange={(e) => setSelectedAccountId(e.target.value)}
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {accounts.length === 0 ? (
              <option value="">Create an account first</option>
            ) : (
              accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.currency})
                </option>
              ))
            )}
          </select>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 px-4 py-3 rounded-xl text-sm border ${
            feedback.type === 'success'
              ? 'bg-green-50 border-green-200 text-green-700'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 bg-gray-100 rounded-lg p-1 w-fit">
        {tabs.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => {
              setTab(key);
              setFeedback(null);
            }}
            className={`flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-md transition-colors ${
              tab === key ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {/* Bank APIs Tab */}
      {tab === 'api' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleConnectBank}
            className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4 h-fit"
          >
            <h2 className="text-base font-semibold text-gray-900">Authorize API Connection</h2>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">API Provider</label>
              <select
                value={provider}
                onChange={(e) => setProvider(e.target.value as BankApiProvider)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="PLAID">Plaid Open Finance</option>
                <option value="OPEN_BANKING">Open Banking (PSD2 / UK)</option>
                <option value="FINICITY">Finicity / Mastercard</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Institution Name
              </label>
              <input
                value={institutionName}
                onChange={(e) => setInstitutionName(e.target.value)}
                placeholder="e.g. Chase, Citibank, Revolut"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Auto-Sync Interval (Hours)
              </label>
              <select
                value={syncIntervalHours}
                onChange={(e) => setSyncIntervalHours(Number(e.target.value))}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value={1}>Every 1 hour</option>
                <option value={6}>Every 6 hours</option>
                <option value={12}>Every 12 hours</option>
                <option value={24}>Daily (24 hours)</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={connecting || !selectedAccountId}
              className="w-full flex items-center justify-center gap-2 bg-indigo-600 text-white py-2.5 rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 transition-colors"
            >
              <Plus className="w-4 h-4" />
              {connecting ? 'Authorizing...' : 'Connect Account API'}
            </button>
          </form>

          <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 shadow-sm p-5">
            <h2 className="text-base font-semibold text-gray-900 mb-4">Connected Financial APIs</h2>
            {connections.length === 0 ? (
              <p className="text-sm text-gray-400 py-10 text-center">
                No bank API connections yet. Authorize a provider on the left to automatically sync transactions.
              </p>
            ) : (
              <div className="space-y-3">
                {connections.map((conn) => (
                  <div
                    key={conn.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-gray-200 rounded-xl p-4"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-gray-900">{conn.institutionName}</span>
                        <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-medium">
                          {conn.provider}
                        </span>
                        <span className="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-700 font-medium">
                          {conn.consentStatus}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 mt-1">
                        Linked to <strong>{conn.account?.name ?? 'Account'}</strong> ·{' '}
                        {conn.lastSyncedAt
                          ? `Last synced ${format(new Date(conn.lastSyncedAt), 'MMM d, HH:mm')}`
                          : 'Never synced'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleToggleAutoSync(conn)}
                        className={`text-xs px-2.5 py-1.5 rounded-lg border font-medium ${
                          conn.autoSyncEnabled
                            ? 'bg-green-50 border-green-200 text-green-700'
                            : 'bg-gray-50 border-gray-200 text-gray-500'
                        }`}
                      >
                        {conn.autoSyncEnabled ? 'Auto-Sync On' : 'Auto-Sync Off'}
                      </button>
                      <button
                        onClick={() => handleSyncConnection(conn.id)}
                        disabled={syncingId === conn.id}
                        className="flex items-center gap-1.5 text-xs bg-indigo-600 text-white px-3 py-1.5 rounded-lg font-medium hover:bg-indigo-700 disabled:opacity-50"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${syncingId === conn.id ? 'animate-spin' : ''}`}
                        />
                        {syncingId === conn.id ? 'Syncing...' : 'Sync Now'}
                      </button>
                      <button
                        onClick={() => handleDeleteConnection(conn.id)}
                        className="p-1.5 text-gray-400 hover:text-red-600 rounded hover:bg-red-50"
                        title="Disconnect"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* CSV Import Tab */}
      {tab === 'csv' && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 space-y-6">
          <label className="flex flex-col items-center justify-center border-2 border-dashed border-gray-300 rounded-xl p-8 cursor-pointer hover:border-indigo-400 hover:bg-indigo-50/30 transition-colors">
            <Upload className="w-8 h-8 text-indigo-500 mb-2" />
            <span className="text-sm font-medium text-gray-700">
              {csvFile ? csvFile.name : 'Click to select a bank CSV statement'}
            </span>
            <span className="text-xs text-gray-400 mt-1">Supports standard CSV exports up to 10 MB</span>
            <input
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => handleCsvSelect(e.target.files?.[0] ?? null)}
            />
          </label>

          {csvHeaders.length > 0 && (
            <>
              <div>
                <h3 className="text-sm font-semibold text-gray-900 mb-3">Column Mapping</h3>
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                  {(['date', 'description', 'amount', 'type', 'merchant'] as const).map((field) => (
                    <div key={field}>
                      <label className="block text-xs font-medium text-gray-500 mb-1 capitalize">
                        {field}
                      </label>
                      <select
                        value={mapping[field] ?? ''}
                        onChange={(e) => setMapping({ ...mapping, [field]: e.target.value })}
                        className="w-full border border-gray-300 rounded-lg px-2.5 py-1.5 text-sm"
                      >
                        <option value="">Auto-detect</option>
                        {csvHeaders.map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-gray-900 mb-2">
                  Preview (First {csvPreviewRows.length} rows)
                </h3>
                <div className="overflow-x-auto border border-gray-200 rounded-lg">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-gray-50 border-b border-gray-200">
                        {csvHeaders.map((h, i) => (
                          <th key={i} className="px-3 py-2 text-left font-semibold text-gray-600">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {csvPreviewRows.map((row, ri) => (
                        <tr key={ri} className="border-b border-gray-100 last:border-b-0">
                          {csvHeaders.map((_, ci) => (
                            <td key={ci} className="px-3 py-2 text-gray-700 whitespace-nowrap">
                              {row[ci] ?? ''}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <button
                onClick={handleCsvImport}
                disabled={importingCsv || !selectedAccountId}
                className="bg-indigo-600 text-white px-5 py-2.5 rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
              >
                {importingCsv ? 'Importing...' : 'Import All Transactions'}
              </button>
            </>
          )}
        </div>
      )}

      {/* PDF Import Tab */}
      {tab === 'pdf' && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-gray-900">Import PDF Bank Statement</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Extracts text-based transaction rows (date, description, debit/credit amount) from PDF statements.
            </p>
          </div>
          <label className="flex flex-col items-center justify-center border-2 border-dashed border-gray-300 rounded-xl p-8 cursor-pointer hover:border-indigo-400 hover:bg-indigo-50/30 transition-colors">
            <FileText className="w-8 h-8 text-indigo-500 mb-2" />
            <span className="text-sm font-medium text-gray-700">
              {pdfFile ? pdfFile.name : 'Click to select a PDF statement'}
            </span>
            <span className="text-xs text-gray-400 mt-1">Text-based PDFs up to 15 MB</span>
            <input
              type="file"
              accept=".pdf,application/pdf"
              className="hidden"
              onChange={(e) => setPdfFile(e.target.files?.[0] ?? null)}
            />
          </label>
          <button
            onClick={handlePdfImport}
            disabled={!pdfFile || importingPdf || !selectedAccountId}
            className="bg-indigo-600 text-white px-5 py-2.5 rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
          >
            {importingPdf ? 'Extracting & Importing...' : 'Extract & Import PDF'}
          </button>
        </div>
      )}

      {/* SMS Import Tab */}
      {tab === 'sms' && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-gray-900">Parse Bank SMS Alerts</h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Paste one SMS alert per line. Supported formats include debit/credit alerts from major banks.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSmsText(SAMPLE_SMS)}
              className="text-xs text-indigo-600 font-medium hover:underline"
            >
              Load Sample SMS
            </button>
          </div>

          <textarea
            value={smsText}
            onChange={(e) => setSmsText(e.target.value)}
            rows={5}
            placeholder="Paste bank SMS transaction alerts (one per line)..."
            className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />

          <button
            onClick={handleParseSms}
            disabled={parsingSms}
            className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
          >
            {parsingSms ? 'Parsing...' : 'Parse SMS Messages'}
          </button>

          {parsedSms.length > 0 && (
            <div className="space-y-4 pt-2">
              <h3 className="text-sm font-semibold text-gray-900">
                Parsed Preview ({parsedSms.length} detected)
              </h3>
              <div className="overflow-x-auto border border-gray-200 rounded-lg">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-200 text-xs text-gray-600">
                      <th className="px-3 py-2 text-left">Type</th>
                      <th className="px-3 py-2 text-left">Merchant</th>
                      <th className="px-3 py-2 text-left">Amount</th>
                      <th className="px-3 py-2 text-left">Date</th>
                      <th className="px-3 py-2 text-right">Confidence</th>
                    </tr>
                  </thead>
                  <tbody>
                    {parsedSms.map((row, idx) => (
                      <tr key={idx} className="border-b border-gray-100 last:border-b-0">
                        <td className="px-3 py-2">
                          <select
                            value={row.type}
                            onChange={(e) =>
                              updateSmsRow(idx, { type: e.target.value as TransactionType })
                            }
                            className="border border-gray-300 rounded px-2 py-1 text-xs"
                          >
                            <option value={TransactionType.EXPENSE}>Expense</option>
                            <option value={TransactionType.INCOME}>Income</option>
                            <option value={TransactionType.TRANSFER}>Transfer</option>
                          </select>
                        </td>
                        <td className="px-3 py-2">
                          <input
                            value={row.merchant}
                            onChange={(e) => updateSmsRow(idx, { merchant: e.target.value })}
                            className="border border-gray-300 rounded px-2 py-1 text-xs w-40"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="number"
                            step="0.01"
                            value={row.amount}
                            onChange={(e) =>
                              updateSmsRow(idx, { amount: Number(e.target.value) || 0 })
                            }
                            className="border border-gray-300 rounded px-2 py-1 text-xs w-24"
                          />
                        </td>
                        <td className="px-3 py-2 text-xs text-gray-600">
                          {format(new Date(row.date), 'yyyy-MM-dd')}
                        </td>
                        <td className="px-3 py-2 text-right text-xs font-medium text-indigo-600">
                          {Math.round(row.confidence * 100)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <button
                onClick={handleConfirmSms}
                disabled={confirmingSms || !selectedAccountId}
                className="bg-green-600 text-white px-5 py-2.5 rounded-lg text-sm font-medium hover:bg-green-700 disabled:opacity-50"
              >
                {confirmingSms ? 'Importing...' : `Confirm & Import ${parsedSms.length} Transactions`}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Import History Tab */}
      {tab === 'history' && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                <th className="px-5 py-3 text-left font-semibold text-gray-700">Date</th>
                <th className="px-5 py-3 text-left font-semibold text-gray-700">Source</th>
                <th className="px-5 py-3 text-left font-semibold text-gray-700">File / Institution</th>
                <th className="px-5 py-3 text-right font-semibold text-gray-700">Records</th>
                <th className="px-5 py-3 text-right font-semibold text-gray-700">Status</th>
              </tr>
            </thead>
            <tbody>
              {loadingLogs ? (
                <tr>
                  <td colSpan={5} className="text-center py-8 text-gray-400">
                    Loading...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center py-10 text-gray-400">
                    No import history yet.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="px-5 py-3 text-gray-600">
                      {format(new Date(log.createdAt), 'MMM d, yyyy HH:mm')}
                    </td>
                    <td className="px-5 py-3 font-medium text-gray-800">{log.source}</td>
                    <td className="px-5 py-3 text-gray-600">{log.fileName}</td>
                    <td className="px-5 py-3 text-right font-semibold text-gray-900">
                      {log.recordCount}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <span className="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-700 font-medium">
                        {log.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
