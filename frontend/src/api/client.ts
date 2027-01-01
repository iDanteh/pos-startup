/**
 * Cliente HTTP base.
 *
 * Por qué no axios: fetch nativo en 2025 es suficiente para un SPA interno.
 * Menos dependencia, mismo resultado. Si necesitamos interceptores globales
 * en el futuro, ky o axios son drop-in replacements.
 */

const BASE = '/api/v1'

export class ApiError extends Error {
  constructor(
    public status:  number,
    public code:    string,
    message:        string,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

function getToken(): string | null {
  return localStorage.getItem('pos_token')
}

export async function apiFetch<T>(
  path:    string,
  options: RequestInit = {},
): Promise<T> {
  const token = getToken()

  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers ?? {}),
    },
  })

  if (!res.ok) {
    let code    = 'UNKNOWN_ERROR'
    let message = `HTTP ${res.status}`
    try {
      const body = await res.json() as { error?: { code?: string; message?: string } }
      code    = body.error?.code    ?? code
      message = body.error?.message ?? message
    } catch { /* ignore parse error */ }
    throw new ApiError(res.status, code, message)
  }

  // 204 No Content
  if (res.status === 204) return undefined as T

  return res.json() as Promise<T>
}
