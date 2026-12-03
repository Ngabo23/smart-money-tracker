import client from './client';
import { ImportLog, SmsParseResult } from '../types';

export interface CsvColumnMapping {
  date: string;
  description: string;
  amount: string;
  type?: string;
  merchant?: string;
}

export const importCsv = (file: File, accountId: string, mapping?: CsvColumnMapping) => {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('accountId', accountId);
  if (mapping && (mapping.date || mapping.description || mapping.amount)) {
    formData.append('mapping', JSON.stringify(mapping));
  }
  return client.post<{ importLog: ImportLog; importedCount: number; message: string }>(
    '/imports/csv',
    formData,
    { headers: { 'Content-Type': 'multipart/form-data' } }
  );
};

export const importPdf = (file: File, accountId: string) => {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('accountId', accountId);
  return client.post<{
    importLog: ImportLog;
    importedCount: number;
    pageCount: number;
    message: string;
  }>('/imports/pdf', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
};

export const parseSms = (messages: string[]) =>
  client.post<{ parsed: SmsParseResult[]; total: number; unparsed: number }>('/imports/sms', {
    messages,
  });

export const confirmSmsImport = (transactions: SmsParseResult[], accountId: string) =>
  client.post<{ importLog: ImportLog; importedCount: number; message: string }>(
    '/imports/sms/confirm',
    { transactions, accountId }
  );

export const getImportHistory = () =>
  client.get<{ logs: ImportLog[] }>('/imports/history');
