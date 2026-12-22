import { QueryClient } from '@tanstack/react-query'

export class ApiError extends Error { constructor(public status: number, message: string) { super(message) } }
export const DEVICE_KEY = 'mitram.device'

export async function api<T = any>(path: string, opts: { method?: string; body?: unknown; token?: string } = {}): Promise<T> {
  const form = opts.body instanceof FormData
  let r: Response
  try {
    r = await fetch('/api' + path, {
      method: opts.method ?? (opts.body ? 'POST' : 'GET'), credentials: 'same-origin',
      headers: { 'X-Requested-With': 'mitram', ...(opts.body && !form ? { 'Content-Type': 'application/json' } : {}), ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}) },
      body: form ? (opts.body as FormData) : opts.body ? JSON.stringify(opts.body) : undefined,
    })
  } catch { throw new ApiError(0, 'offline') }
  if (r.status === 204) return undefined as T
  const data = await r.json().catch(() => null)
  if (!r.ok) throw new ApiError(r.status, typeof data?.detail === 'string' ? data.detail : r.status >= 500 ? 'server' : 'Request failed')
  return data
}

export const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 20_000, networkMode: 'always', retry: (n, e) => n < 2 && (e as ApiError).status !== 401 && ((e as ApiError).status === 0 || (e as ApiError).status >= 500) }, mutations: { networkMode: 'always' } },
})
