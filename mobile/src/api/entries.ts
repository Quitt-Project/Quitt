import type { EntryFormData } from '@/components/EntryForm';
import type { Attachment } from '@/context/attachments';
import { File } from 'expo-file-system';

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
  photo_count: number;
};

export function createEntry(token: string, data: EntryFormData): Promise<Entry> {
  return apiRequest<Entry>('/entries', {
    method: 'POST',
    body: data,
    token,
  });
}

export type EntryFilters = {
  year?: number;
  category?: string;
  q?: string;
};

export function listEntries(token: string, filters: EntryFilters = {}): Promise<Entry[]> {
  const params = new URLSearchParams();

  if (filters.year !== undefined) params.set('year', String(filters.year));
  if (filters.category) params.set('category', filters.category);
  if (filters.q) params.set('q', filters.q);

  const query = params.toString();
  return apiRequest<Entry[]>(query ? `/entries?${query}` : '/entries', { token });
}

export function uploadPhoto(token: string, entryId: number, attachment: Attachment) {
  const form = new FormData();
  form.append('photo', new File(attachment.uri));

  return apiRequest(`/entries/${entryId}/photos`, {
    method: 'POST',
    body: form,
    token,
    timeoutMs: 60000,
  });
}
