import { apiFetch } from './client'

// ── DTOs ──────────────────────────────────────────────────────────────────────

export interface RoleDto {
  id:          string
  name:        string
  isSystem:    boolean
  permissions: string[]
}

export interface UserDto {
  id:           string
  name:         string
  email:        string
  isActive:     boolean
  createdAt:    string
  roleId:       string
  roleName:     string
  roleIsSystem: boolean
}

// ── API calls ─────────────────────────────────────────────────────────────────

export function listUsers(): Promise<{ items: UserDto[] }> {
  return apiFetch('/users')
}

export function listRoles(): Promise<RoleDto[]> {
  return apiFetch('/roles')
}

export function createUser(data: {
  name:     string
  email:    string
  password: string
  roleId:   string
}): Promise<{ userId: string }> {
  return apiFetch('/users', { method: 'POST', body: JSON.stringify(data) })
}

export function updateUser(id: string, data: {
  name?:     string
  isActive?: boolean
  roleId?:   string
}): Promise<void> {
  return apiFetch(`/users/${id}`, { method: 'PATCH', body: JSON.stringify(data) })
}

export function deleteUser(id: string): Promise<void> {
  return apiFetch(`/users/${id}`, { method: 'DELETE' })
}
