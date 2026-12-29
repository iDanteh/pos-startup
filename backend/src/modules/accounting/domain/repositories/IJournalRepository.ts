// CONTRATO — Accounting Module
// Implementar en: src/modules/accounting/infrastructure/repositories/JournalRepository.ts

import { PoolClient } from 'pg'

export interface JournalEntryRecord {
  id:            string
  tenantId:      string
  description:   string
  referenceType: 'SALE' | 'PURCHASE_ORDER' | 'REFUND' | 'ADJUSTMENT' | 'CASH_MOVEMENT'
  referenceId:   string
  createdBy:     string
  createdAt:     Date
  lines:         JournalLinRecord[]
}

export interface JournalLinRecord {
  id:              string
  journalEntryId:  string
  tenantId:        string
  accountId:       string
  debit:           number    // Siempre >= 0
  credit:          number    // Siempre >= 0
  description?:    string
}

export interface AccountRecord {
  id:        string
  tenantId:  string
  parentId:  string | null
  code:      string
  name:      string
  type:      'ASSET' | 'LIABILITY' | 'EQUITY' | 'REVENUE' | 'EXPENSE'
  isSystem:  boolean
  isActive:  boolean
}

export interface IJournalRepository {
  // REGLA: sum(debits) debe = sum(credits) antes de llamar save
  save(entry: JournalEntryRecord, client?: PoolClient): Promise<void>
  findByReference(referenceType: string, referenceId: string, tenantId: string): Promise<JournalEntryRecord[]>
}

export interface IAccountRepository {
  findAll(tenantId: string): Promise<AccountRecord[]>
  findByCode(code: string, tenantId: string): Promise<AccountRecord | null>
  save(account: AccountRecord): Promise<void>
}
