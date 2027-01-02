import { apiFetch } from './client'

export interface LoginResponse {
  accessToken: string
  tenantId:    string
  userId:      string
  userName:    string
  permissions: string[]
}

export function login(slug: string, email: string, password: string) {
  return apiFetch<LoginResponse>('/auth/login', {
    method: 'POST',
    body:   JSON.stringify({ slug, email, password }),
  })
}

export interface RegisterResponse {
  tenantId: string
  userId:   string
  message:  string
}

export function register(data: {
  tenantName:    string
  slug:          string
  businessType:  'RESTAURANT' | 'GROCERY' | 'RETAIL' | 'PHARMACY'
  ownerName:     string
  ownerEmail:    string
  ownerPassword: string
}) {
  return apiFetch<RegisterResponse>('/auth/register', {
    method: 'POST',
    body:   JSON.stringify(data),
  })
}
