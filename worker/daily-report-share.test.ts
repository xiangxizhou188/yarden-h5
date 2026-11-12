import { expect, it, vi } from 'vitest';
import worker from './index';

it('forwards only the share token and preserves revocation without caching', async () => {
  const token = 'a'.repeat(43);
  const fetch = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () => Response.json({ success: false }, { status: 404 }));
  const env = { API_BASE_URL: 'https://api.example', BACKEND: { fetch } } as unknown as Env;
  const url = `https://h5.example/api/daily-report-shares/${token}?facilityName=OTHER`;
  const response = await worker.fetch(new Request(url, { headers: { Authorization: 'Bearer ignored', Cookie: 'ignored' } }), env);
  expect(response.status).toBe(404);
  expect(response.headers.get('Cache-Control')).toBe('private, no-store');
  const [path, init] = fetch.mock.calls[0];
  expect(path).toBe(`https://api.example/daily-report-shares/${token}`);
  expect(new Headers(init.headers).has('Authorization')).toBe(false);
  expect(new Headers(init.headers).has('Cookie')).toBe(false);
  expect((await worker.fetch(new Request(url, { method: 'POST' }), env)).status).toBe(405);
  expect(fetch).toHaveBeenCalledTimes(1);
});
