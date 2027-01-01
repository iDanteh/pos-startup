import { apiFetch } from './client'

export interface CashSessionDto {
  id:          string
  terminalId:  string
  status:      'OPEN' | 'CLOSED'
  openingCash: number
  closingCash: number | null
  salesCount:  number
  salesTotal:  number
  cashTotal:   number
  cardTotal:   number
  openedAt:    string
  closedAt:    string | null
}

export interface SaleLineDto {
  productId:      string
  productName:    string
  quantity:       number
  unitPrice:      number
  discountAmount: number
  subtotal:       number
  taxAmount:      number
  total:          number
}

export interface SaleDto {
  id:             string
  status:         'OPEN' | 'CLOSED' | 'VOIDED'
  cashSessionId:  string | null
  terminalId:     string | null
  subtotal:       number
  taxAmount:      number
  discountAmount: number
  total:          number
  cashierName:    string
  notes:          string | null
  items:          SaleLineDto[]
  payments:       { method: string; amount: number; cashChange: number | null }[]
  createdAt:      string
  closedAt:       string | null
}

export function openSession(terminalId: string, openingCash: number) {
  return apiFetch<{ sessionId: string }>('/cash-sessions', {
    method: 'POST',
    body:   JSON.stringify({ terminalId, openingCash }),
  })
}

export function getCurrentSession(terminalId: string) {
  return apiFetch<CashSessionDto>(`/cash-sessions/current?terminalId=${terminalId}`)
}

export function closeSession(sessionId: string, closingCash: number) {
  return apiFetch<void>(`/cash-sessions/${sessionId}/close`, {
    method: 'POST',
    body:   JSON.stringify({ closingCash }),
  })
}

export interface CreateSalePayload {
  cashSessionId: string
  items: { productId: string; quantity: number; discountType?: string; discountValue?: number }[]
  payments: { method: string; amount: number; cashTendered?: number; reference?: string }[]
  notes?: string
}

export function createSale(payload: CreateSalePayload) {
  return apiFetch<{ saleId: string }>('/sales', {
    method: 'POST',
    body:   JSON.stringify(payload),
  })
}

export function listSales(cashSessionId?: string, page = 1) {
  const qs = new URLSearchParams({ page: String(page), limit: '50' })
  if (cashSessionId) qs.set('cashSessionId', cashSessionId)
  return apiFetch<{ items: SaleDto[]; total: number }>(`/sales?${qs}`)
}

export function getSale(id: string) {
  return apiFetch<SaleDto>(`/sales/${id}`)
}

export function voidSale(id: string) {
  return apiFetch<void>(`/sales/${id}/void`, { method: 'POST' })
}
