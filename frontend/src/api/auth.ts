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
