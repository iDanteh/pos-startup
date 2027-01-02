import { apiFetch } from './client'

export interface SettingsDto {
  id:             string
  name:           string
  slug:           string
  businessType:   'RESTAURANT' | 'GROCERY' | 'RETAIL' | 'PHARMACY'
  rfc:            string | null
  phone:          string | null
  currency:       string
  timezone:       string
  taxRate:        number          // fracción: 0.16 = 16%
  invoiceEnabled: boolean
  modules:        ('TABLES' | 'KITCHEN' | 'DELIVERY')[]
  plan:           string
  planStatus:     string
}

export interface PatchSettingsDto {
  name?:           string
  rfc?:            string | null
  phone?:          string | null
  taxRate?:        number
  invoiceEnabled?: boolean
  modules?:        ('TABLES' | 'KITCHEN' | 'DELIVERY')[]
  timezone?:       string
}

export function getSettings(): Promise<SettingsDto> {
  return apiFetch('/settings')
}

export function patchSettings(data: PatchSettingsDto): Promise<void> {
  return apiFetch('/settings', { method: 'PATCH', body: JSON.stringify(data) })
}
