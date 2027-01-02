const BASE = '/api/v1'

export interface TenantDto {
  id:           string
  name:         string
  slug:         string
  businessType: string
  isActive:     boolean
  createdAt:    string
  plan:         string
  planStatus:   string
  userCount:    number
}

async function adminFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const secret = sessionStorage.getItem('admin_secret') ?? ''
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${secret}`,
      ...(options.headers ?? {}),
    },
  })
  if (!res.ok) {
    let message = `HTTP ${res.status}`
    try {
      const body = await res.json() as { error?: { message?: string } }
      message = body.error?.message ?? message
    } catch { /* ignore */ }
    throw new Error(message)
  }
  if (res.status === 204) return undefined as T
  return res.json() as Promise<T>
}

export function listTenants(): Promise<TenantDto[]> {
  return adminFetch('/admin/tenants')
}

export function setTenantActive(id: string, isActive: boolean): Promise<void> {
  return adminFetch(`/admin/tenants/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ isActive }),
  })
}
