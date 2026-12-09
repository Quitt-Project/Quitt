import type { EntryFormData } from '@/components/EntryForm';
import type { Attachment } from '@/context/attachments';
import { File } from 'expo-file-system';

import { apiRequest } from './client';

export type Entry = EntryFormData & {
  id: number;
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
