import { apiRequest } from '@/api/client';
import { listEntries } from '@/api/entries';

jest.mock('@/api/client', () => ({ apiRequest: jest.fn() }));
jest.mock('expo-file-system', () => ({ File: jest.fn() }));

const mockedApiRequest = jest.mocked(apiRequest);

beforeEach(() => {
  mockedApiRequest.mockReset();
  mockedApiRequest.mockResolvedValue([]);
});

describe('listEntries', () => {
  test('calls /entries without a query string when there are no filters', async () => {
    await listEntries('token');

    expect(mockedApiRequest).toHaveBeenCalledWith('/entries', { token: 'token' });
  });

  test('sends year, category and search as query params', async () => {
    await listEntries('token', { year: 2026, category: 'trips', q: 'bahn' });

    expect(mockedApiRequest).toHaveBeenCalledWith('/entries?year=2026&category=trips&q=bahn', {
      token: 'token',
    });
  });

  test('sends only the year when nothing else is set', async () => {
    await listEntries('token', { year: 2025 });

    expect(mockedApiRequest).toHaveBeenCalledWith('/entries?year=2025', { token: 'token' });
  });

  test('leaves out an empty search and an undefined category', async () => {
    await listEntries('token', { year: 2026, category: undefined, q: '' });

    expect(mockedApiRequest).toHaveBeenCalledWith('/entries?year=2026', { token: 'token' });
  });

  test('encodes special characters in the search', async () => {
    await listEntries('token', { q: 'müll & co' });

    expect(mockedApiRequest).toHaveBeenCalledWith('/entries?q=m%C3%BCll+%26+co', {
      token: 'token',
    });
  });

  test('returns the entries from the api', async () => {
    const entries = [{ id: 1 }];
    mockedApiRequest.mockResolvedValue(entries);

    await expect(listEntries('token', { year: 2026 })).resolves.toBe(entries);
  });
});
