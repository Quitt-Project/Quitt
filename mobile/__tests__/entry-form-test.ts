import { parseEuroToCents, toISODate } from '@/components/EntryForm';

describe('parseEuroToCents', () => {
  test.each([
    ['19,99', 1999],
    ['19.99', 1999],
    ['5', 500],
    ['3,5', 350],
    [' 12,00 ', 1200],
    ['9999999,99', 999999999],
  ])('parses %p to %p cents', (input, expected) => {
    expect(parseEuroToCents(input)).toBe(expected);
  });

  test.each(['', 'abc', '1,999', '12345678', '-5', '1,2,3'])('rejects %p', (input) => {
    expect(parseEuroToCents(input)).toBeNull();
  });

  test('returns 0 for "0", the form rejects it separately', () => {
    expect(parseEuroToCents('0')).toBe(0);
  });
});

describe('toISODate', () => {
  test('formats with leading zeros', () => {
    expect(toISODate(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  test('uses the local date, not UTC', () => {
    expect(toISODate(new Date(2026, 11, 2, 0, 30))).toBe('2026-12-02');
  });
});
