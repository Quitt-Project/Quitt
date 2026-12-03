import type { EntryFormData } from '@/components/EntryForm';

import { apiRequest } from './client';

export type Entry = EntryFormData & {
  ide: number;
  kind: 'receipt' | 'trip';
  created_at: string;
};

export function createEntry(token: string, data: EntryFormData): Promise<Entry> {
  return apiRequest<Entry>('/entries', {
    method: 'POST',
    body: data,
    token,
  });
}
