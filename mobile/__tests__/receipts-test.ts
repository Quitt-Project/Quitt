import type { Entry } from '@/api/entries';
import { filterEntries, formatEntryValue, groupedByMonth, isPhotoMissing } from '@/utils/receipts';

function entry(overrides: Partial<Entry>): Entry {
  return {
    id: 1,
    kind: 'receipt',
    amount: 1000,
    entry_date: '2026-12-09',
    category: 'work_equipment',
    note: null,
    distance_km: null,
    days: null,
    created_at: '2026-12-09T10:00:00Z',
    photo_count: 1,
    ...overrides,
  };
}

describe('groupedByMonth', () => {
  test('returns no sections for no entries', () => {
    expect(groupedByMonth([])).toEqual([]);
  });

  test('groups by month, newest month first', () => {
    const sections = groupedByMonth([
      entry({ id: 1, entry_date: '2026-11-03' }),
      entry({ id: 2, entry_date: '2026-12-01' }),
      entry({ id: 3, entry_date: '2026-11-20' }),
    ]);

    expect(sections.map((section) => section.key)).toEqual(['2026-12', '2026-11']);
    expect(sections[1].data.map((item) => item.id)).toEqual([3, 1]);
  });

  test('sorts entries on the same day by newest id first', () => {
    const sections = groupedByMonth([
      entry({ id: 4, entry_date: '2026-12-05' }),
      entry({ id: 7, entry_date: '2026-12-05' }),
    ]);

    expect(sections[0].data.map((item) => item.id)).toEqual([7, 4]);
  });

  test('sums amounts and counts entries, entries without amount count as 0', () => {
    const [section] = groupedByMonth([
      entry({ id: 1, amount: 1999 }),
      entry({ id: 2, amount: null }),
      entry({ id: 3, amount: 1 }),
    ]);

    expect(section.total).toBe(2000);
    expect(section.count).toBe(3);
  });

  test('does not change the input order', () => {
    const input = [
      entry({ id: 1, entry_date: '2026-01-01' }),
      entry({ id: 2, entry_date: '2026-12-01' }),
    ];
    groupedByMonth(input);

    expect(input.map((item) => item.id)).toEqual([1, 2]);
  });
});

describe('filterEntries', () => {
  const entries = [
    entry({ id: 1, entry_date: '2026-03-01', category: 'work_equipment', note: 'Laptop' }),
    entry({ id: 2, entry_date: '2026-05-01', category: 'trips', note: null }),
    entry({ id: 3, entry_date: '2025-05-01', category: 'trips', note: 'Zug nach Berlin' }),
  ];

  const ids = (result: Entry[]) => result.map((item) => item.id);

  test('keeps only entries of the selected year', () => {
    expect(ids(filterEntries(entries, 2026, 'all', ''))).toEqual([1, 2]);
    expect(ids(filterEntries(entries, 2025, 'all', ''))).toEqual([3]);
  });

  test('filters by category', () => {
    expect(ids(filterEntries(entries, 2026, 'trips', ''))).toEqual([2]);
  });

  test('searches the note, ignoring case and spaces around the query', () => {
    expect(ids(filterEntries(entries, 2026, 'all', '  LAPTOP '))).toEqual([1]);
  });

  test('searches the German category label, not the key', () => {
    expect(ids(filterEntries(entries, 2026, 'all', 'fahrten'))).toEqual([2]);
    expect(ids(filterEntries(entries, 2026, 'all', 'trips'))).toEqual([]);
  });

  test('returns nothing when no entry matches', () => {
    expect(ids(filterEntries(entries, 2026, 'all', 'xyz'))).toEqual([]);
  });

  test('combines year, category and search', () => {
    expect(ids(filterEntries(entries, 2025, 'trips', 'berlin'))).toEqual([3]);
    expect(ids(filterEntries(entries, 2026, 'trips', 'berlin'))).toEqual([]);
  });
});

describe('formatEntryValue', () => {
  test('shows the amount for receipts', () => {
    // toLocaleString uses a non-breaking space before €
    expect(formatEntryValue(entry({ amount: 1250 }))).toEqual({
      text: '12,50 €',
      label: '12,50 €',
    });
  });

  test('shows distance and days for trips', () => {
    expect(
      formatEntryValue(entry({ kind: 'trip', amount: null, distance_km: 1200, days: 5 })),
    ).toEqual({ text: '1.200 km · 5 Tage', label: '1.200 Kilometer, 5 Tage' });
  });

  test('uses singular for one day', () => {
    expect(
      formatEntryValue(entry({ kind: 'trip', amount: null, distance_km: null, days: 1 })),
    ).toEqual({ text: '1 Tag', label: '1 Tag' });
  });

  test('falls back to a dash when nothing is set', () => {
    expect(formatEntryValue(entry({ kind: 'trip', amount: null }))).toEqual({
      text: '–',
      label: 'kein Betrag',
    });
  });
});

describe('isPhotoMissing', () => {
  test('is true for a receipt without photos', () => {
    expect(isPhotoMissing(entry({ kind: 'receipt', photo_count: 0 }))).toBe(true);
  });

  test('is false for a receipt with a photo', () => {
    expect(isPhotoMissing(entry({ kind: 'receipt', photo_count: 1 }))).toBe(false);
  });

  test('is false for a trip, it has no photo by design', () => {
    expect(isPhotoMissing(entry({ kind: 'trip', amount: null, photo_count: 0 }))).toBe(false);
  });
});
