import { act, renderHook, waitFor } from '@testing-library/react-native';

import { getMe, login } from '@/api/auth';
import { apiRequest } from '@/api/client';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import * as tokenStorage from '@/storage/token';

jest.mock('@/api/config', () => ({ API_URL: 'http://test' }));
jest.mock('@/api/auth', () => ({
  login: jest.fn(),
  register: jest.fn(),
  getMe: jest.fn(),
}));
jest.mock('@/storage/token', () => ({
  getToken: jest.fn(),
  setToken: jest.fn(),
  deleteToken: jest.fn(),
}));

const USER = { id: 1, name: 'Anna', email: 'anna@example.com' };

function mockFetch401() {
  jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: false,
    status: 401,
    json: () => Promise.resolve({ detail: 'Invalid or expired token' }),
  } as Response);
}

async function renderSignedIn(token: string) {
  jest.mocked(login).mockResolvedValue(token);
  const hook = await renderHook(() => useAuth(), { wrapper: AuthProvider });
  await waitFor(() => expect(hook.result.current.isLoading).toBe(false));

  await act(async () => {
    await hook.result.current.signIn('anna@example.com', 'secret');
  });
  expect(hook.result.current.token).toBe(token);
  return hook;
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(getMe).mockResolvedValue(USER);
  jest.mocked(tokenStorage.getToken).mockResolvedValue(null);
  jest.mocked(tokenStorage.setToken).mockResolvedValue();
  jest.mocked(tokenStorage.deleteToken).mockResolvedValue();
});

afterEach(() => {
  jest.restoreAllMocks();
});

test('parallel 401s sign out and set sessionExpired only once', async () => {
  const { result } = await renderSignedIn('token-1');
  mockFetch401();

  await act(async () => {
    await Promise.allSettled([
      apiRequest('/entries', { token: 'token-1' }),
      apiRequest('/entries', { token: 'token-1' }),
      apiRequest('/me', { token: 'token-1' }),
    ]);
  });

  expect(tokenStorage.deleteToken).toHaveBeenCalledTimes(1);
  expect(result.current.token).toBeNull();
  expect(result.current.user).toBeNull();
  expect(result.current.sessionExpired).toBe(true);
});

test('a late 401 from an old token does not sign out the new session', async () => {
  const { result } = await renderSignedIn('new-token');
  mockFetch401();

  await act(async () => {
    await apiRequest('/entries', { token: 'old-token' }).catch(() => {});
  });

  expect(tokenStorage.deleteToken).not.toHaveBeenCalled();
  expect(result.current.token).toBe('new-token');
  expect(result.current.user).toEqual(USER);
  expect(result.current.sessionExpired).toBe(false);
});

test('signOut() clears token and user without setting sessionExpired', async () => {
  const { result } = await renderSignedIn('token-1');

  await act(async () => {
    await result.current.signOut();
  });

  expect(tokenStorage.deleteToken).toHaveBeenCalledTimes(1);
  expect(result.current.token).toBeNull();
  expect(result.current.user).toBeNull();
  expect(result.current.sessionExpired).toBe(false);
});

test('signIn() after an expired session clears sessionExpired', async () => {
  const { result } = await renderSignedIn('token-1');
  mockFetch401();

  await act(async () => {
    await apiRequest('/entries', { token: 'token-1' }).catch(() => {});
  });
  expect(result.current.sessionExpired).toBe(true);

  jest.mocked(login).mockResolvedValue('token-2');
  await act(async () => {
    await result.current.signIn('anna@example.com', 'secret');
  });

  expect(result.current.token).toBe('token-2');
  expect(result.current.sessionExpired).toBe(false);
});

test('logs a warning when the token cannot be deleted after a 401', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  const { result } = await renderSignedIn('token-1');
  const storageError = new Error('SecureStore failed');
  jest.mocked(tokenStorage.deleteToken).mockRejectedValue(storageError);
  mockFetch401();

  await act(async () => {
    await apiRequest('/entries', { token: 'token-1' }).catch(() => {});
  });

  await waitFor(() => expect(warn).toHaveBeenCalledWith('Failed to delete token', storageError));
  expect(result.current.token).toBeNull();
  expect(result.current.sessionExpired).toBe(true);
});
