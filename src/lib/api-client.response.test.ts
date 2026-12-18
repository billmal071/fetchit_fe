/**
 * @jest-environment node
 *
 * Node env so these use real `Response` objects, whose bodies can be read
 * only once (like a real fetch), unlike a hand-rolled mock.
 */
import { ApiError, apiClient } from './api-client';

const originalFetch = global.fetch;

const respond = (status: number, body: string | null) => {
  global.fetch = jest.fn(async () => new Response(body, { status })) as unknown as typeof fetch;
};

describe('apiClient response parsing', () => {
  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('surfaces a proxy HTML 502 as an ApiError carrying the status', async () => {
    respond(502, '<html><body>Bad Gateway</body></html>');
    const err = (await apiClient.get('/x').catch((e) => e)) as ApiError;
    expect(err).toBeInstanceOf(ApiError);
    expect(err.statusCode).toBe(502);
  });

  it('surfaces a non-JSON 413 as an ApiError', async () => {
    respond(413, 'Payload Too Large');
    const err = (await apiClient.post('/x', { a: 1 }).catch((e) => e)) as ApiError;
    expect(err).toBeInstanceOf(ApiError);
    expect(err.statusCode).toBe(413);
  });

  it('resolves an empty 204 without throwing', async () => {
    respond(204, null);
    await expect(apiClient.delete('/x')).resolves.toEqual({});
  });

  it('resolves a 200 with an empty (non-null) body without throwing', async () => {
    respond(200, '');
    await expect(apiClient.get('/x')).resolves.toEqual({});
  });

  it('keeps the JSON error envelope on failures', async () => {
    respond(400, JSON.stringify({ statusCode: 400, message: 'Bad input' }));
    await expect(apiClient.get('/x')).rejects.toMatchObject({
      message: 'Bad input',
      statusCode: 400,
    });
  });

  it('parses a normal JSON success body', async () => {
    respond(200, JSON.stringify({ success: true, data: { id: 1 } }));
    await expect(apiClient.get('/x')).resolves.toEqual({ success: true, data: { id: 1 } });
  });
});
