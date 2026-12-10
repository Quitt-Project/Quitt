import { ApiError, apiRequest, setUnauthorizedHandler } from '@/api/client';

jest.mock('@/api/config', () => ({ API_URL: 'http://test' }));

function mockFetch(status: number, body: unknown = {}) {
  jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  } as Response);
}

afterEach(() => {
  setUnauthorizedHandler(null);
  jest.restoreAllMocks();
});

describe('apiRequest 401 handling', () => {
  test('calls the unauthorized handler with the token on 401', async () => {
    const handler = jest.fn();
    setUnauthorizedHandler(handler);
    mockFetch(401, { detail: 'Could not validate credentials' });

    await expect(apiRequest('/entries', { token: 'expired-token' })).rejects.toMatchObject({
      status: 401,
    });
    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler).toHaveBeenCalledWith('expired-token');
  });

  test('does not call the handler on 401 without a token (wrong password)', async () => {
    const handler = jest.fn();
    setUnauthorizedHandler(handler);
    mockFetch(401, { detail: 'Incorrect email or password' });

    await expect(apiRequest('/login', { method: 'POST', body: {} })).rejects.toBeInstanceOf(
      ApiError,
    );
    expect(handler).not.toHaveBeenCalled();
  });

  test('does not call the handler on other errors', async () => {
    const handler = jest.fn();
    setUnauthorizedHandler(handler);
    mockFetch(500);

    await expect(apiRequest('/entries', { token: 'valid-token' })).rejects.toMatchObject({
      status: 500,
    });
    expect(handler).not.toHaveBeenCalled();
  });

  test('still throws the error when no handler is registered', async () => {
    mockFetch(401);

    await expect(apiRequest('/entries', { token: 'expired-token' })).rejects.toMatchObject({
      status: 401,
    });
  });
});
