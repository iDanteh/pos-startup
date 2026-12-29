// DTOs de entrada y salida para el módulo Accounting

// ── Entrada ──────────────────────────────────────────────────
export interface CreateAccountDto {
  parentId?:  string
  code:       string
  name:       string
  type:       'ASSET' | 'LIABILITY' | 'EQUITY' | 'REVENUE' | 'EXPENSE'
}

export interface ManualJournalEntryDto {
  description: string
  lines: {
    accountId:    string
    debit:        number
    credit:       number
    description?: string
  }[]
}

// ── Salida ───────────────────────────────────────────────────
export interface BalanceSheetDto {
  assets: {
    total: number
    accounts: { code: string; name: string; balance: number }[]
  }
  liabilities: {
    total: number
    accounts: { code: string; name: string; balance: number }[]
  }
  equity: {
    total: number
    accounts: { code: string; name: string; balance: number }[]
  }
  periodStart: string
  periodEnd:   string
}

export interface IncomeStatementDto {
  revenue: {
    total: number
    accounts: { code: string; name: string; balance: number }[]
  }
  expenses: {
    total: number
    accounts: { code: string; name: string; balance: number }[]
  }
  netIncome: number
  periodStart: string
  periodEnd:   string
}
