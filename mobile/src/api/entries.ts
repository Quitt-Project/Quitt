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

export function listEntries(token: string): Promise<Entry[]> {
  return apiRequest<Entry[]>('/entries', { token });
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
