import { apiFetch } from './client'

// ── DTOs ──────────────────────────────────────────────────────────────────────

export interface AccountDto {
  id:       string
  code:     string
  name:     string
  type:     'ASSET' | 'LIABILITY' | 'EQUITY' | 'REVENUE' | 'EXPENSE'
  isSystem: boolean
}

export interface IncomeStatementDto {
  revenue:  { total: number; accounts: { code: string; name: string; balance: number }[] }
  expenses: { total: number; accounts: { code: string; name: string; balance: number }[] }
  netIncome:   number
  periodStart: string
  periodEnd:   string
}

export interface JournalLineDto {
  code:        string
  name:        string
  debit:       number
  credit:      number
  description: string | null
}

export interface JournalEntryDto {
  id:            string
  description:   string
  referenceType: string
  referenceId:   string
  createdAt:     string
  lines:         JournalLineDto[]
}

export interface JournalPageDto {
  items: JournalEntryDto[]
  total: number
  page:  number
  limit: number
}

// ── API calls ─────────────────────────────────────────────────────────────────

export function getSummary(from: string, to: string): Promise<IncomeStatementDto> {
  return apiFetch(`/accounting/summary?from=${from}&to=${to}`)
}

export function getJournal(from: string, to: string, page = 1): Promise<JournalPageDto> {
  return apiFetch(`/accounting/journal?from=${from}&to=${to}&page=${page}&limit=50`)
}

export function getAccounts(): Promise<{ items: AccountDto[] }> {
  return apiFetch('/accounting/accounts')
}
