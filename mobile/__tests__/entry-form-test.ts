import { getAmountError, parseEuroToCents, toISODate } from '@/components/EntryForm';

describe('parseEuroToCents', () => {
  test.each([
    ['19,99', 1999],
    ['19.99', 1999],
    ['5', 500],
    ['3,5', 350],
    [' 12,00 ', 1200],
    ['9999999,99', 999999999],
    ['1.234,56', 123456],
    ['1.000', 100000],
    ['9.999.999,99', 999999999],
    ['12345678', 1234567800],
    ['10.000.000', 1000000000],
    ['00000005', 500],
  ])('parses %p to %p cents', (input, expected) => {
    expect(parseEuroToCents(input)).toBe(expected);
  });

  test.each(['', 'abc', '1,999', '-5', '1,2,3', '1.2345', '1.234,567'])('rejects %p', (input) => {
    expect(parseEuroToCents(input)).toBeNull();
  });

  test('returns 0 for "0", the form rejects it separately', () => {
    expect(parseEuroToCents('0')).toBe(0);
  });
});

describe('getAmountError', () => {
  test.each([
    ['', 'Bitte einen Betrag eingeben, z. B. 19,99'],
    ['   ', 'Bitte einen Betrag eingeben, z. B. 19,99'],
    ['0', 'Der Betrag muss größer als 0 sein'],
    ['0,00', 'Der Betrag muss größer als 0 sein'],
    ['abc', 'Betrag als Zahl eingeben, z. B. 19,99'],
    ['-5', 'Betrag als Zahl eingeben, z. B. 19,99'],
    ['1,999', 'Betrag als Zahl eingeben, z. B. 19,99'],
    ['12345678', 'Betrag zu hoch. Bitte Eingabe prüfen.'],
    ['10.000.000', 'Betrag zu hoch. Bitte Eingabe prüfen.'],
    ['10000000,00', 'Betrag zu hoch. Bitte Eingabe prüfen.'],
    ['12345678,999', 'Betrag als Zahl eingeben, z. B. 19,99'],
  ])('returns the right message for %p', (input, expected) => {
    expect(getAmountError(input)).toBe(expected);
  });

  test.each(['19,99', '1.234,56', '5', '00000005', '9.999.999,99'])(
    'returns null for valid %p',
    (input) => {
      expect(getAmountError(input)).toBeNull();
    },
  );
});

describe('toISODate', () => {
  test('formats with leading zeros', () => {
    expect(toISODate(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  test('uses the local date, not UTC', () => {
    expect(toISODate(new Date(2026, 11, 2, 0, 30))).toBe('2026-12-02');
  });
});
