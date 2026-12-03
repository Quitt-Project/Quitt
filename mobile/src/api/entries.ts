import type { EntryFormData } from '@/components/EntryForm';

import { apiRequest } from './client';

export type Entry = {
  id: number;
  kind: 'receipt' | 'trip';
  amount: number | null;
  entry_date: string;
  category: string;
  note: string | null;
  distance_km: number | null;
  days: number | null;
  created_at: string;
};

export function createEntry(token: string, data: EntryFormData): Promise<Entry> {
  return apiRequest<Entry>('/entries', {
    method: 'POST',
    body: data,
    token,
  });
}

export function listEntries(token: string): Promise<Entry[]> {
  return apiRequest<Entry[]>('/entries', { token });
}
