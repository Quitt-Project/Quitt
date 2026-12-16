import type { Entry } from '@/api/entries';
import { CATEGORIES } from '@/components/EntryForm';

export const CATEGORY_LABELS: Record<string, string> = Object.fromEntries(
  CATEGORIES.map((item) => [item.key, item.label]),
);

export type Section = { key: string; title: string; total: number; count: number; data: Entry[] };

export function parseDate(isoDate: string): Date {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function formatEuro(cents: number): string {
  return (cents / 100).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
}

/** What a row shows on the right: the amount for receipts, km and days for trips. */
export function formatEntryValue(entry: Entry): { text: string; label: string } {
  if (entry.kind === 'trip') {
    const text: string[] = [];
    const label: string[] = [];
    if (entry.distance_km !== null) {
      const km = entry.distance_km.toLocaleString('de-DE');
      text.push(`${km} km`);
      label.push(`${km} Kilometer`);
    }
    if (entry.days !== null) {
      const days = entry.days === 1 ? '1 Tag' : `${entry.days} Tage`;
      text.push(days);
      label.push(days);
    }
    if (text.length > 0) return { text: text.join(' · '), label: label.join(', ') };
  }
  if (entry.amount !== null) {
    const amount = formatEuro(entry.amount);
    return { text: amount, label: amount };
  }
  return { text: '–', label: 'kein Betrag' };
}

/** Receipts need a photo. Trips (Strecke) have none by design, so they never miss one. */
export function isPhotoMissing(entry: Entry): boolean {
  return entry.kind === 'receipt' && entry.photo_count === 0;
}

export function filterEntries(
  entries: Entry[],
  year: number,
  category: string,
  search: string,
): Entry[] {
  const query = search.trim().toLowerCase();
  return entries.filter((entry) => {
    if (Number(entry.entry_date.slice(0, 4)) !== year) return false;
    if (category !== 'all' && entry.category !== category) return false;
    if (!query) return true;
    const label = (CATEGORY_LABELS[entry.category] ?? entry.category).toLowerCase();
    return (entry.note ?? '').toLowerCase().includes(query) || label.includes(query);
  });
}

export function groupedByMonth(entries: Entry[]): Section[] {
  const sorted = [...entries].sort(
    (a, b) => b.entry_date.localeCompare(a.entry_date) || b.id - a.id,
  );

  const sections: Section[] = [];
  for (const entry of sorted) {
    const key = entry.entry_date.slice(0, 7);
    let section = sections.at(-1);
    if (!section || section.key !== key) {
      const title = parseDate(entry.entry_date).toLocaleDateString('de-DE', {
        month: 'long',
        year: 'numeric',
      });
      section = { key, title, total: 0, count: 0, data: [] };
      sections.push(section);
    }
    section.data.push(entry);
    section.total += entry.amount ?? 0;
    section.count += 1;
  }
  return sections;
}
