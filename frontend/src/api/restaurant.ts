import { apiFetch } from './client'

// ── DTOs ─────────────────────────────────────────────────────────────────────

export interface ZoneDto {
  id:       string
  name:     string
  isActive: boolean
}

export interface TableDto {
  id:       string
  number:   string
  zone:     string | null
  capacity: number
  status:   'AVAILABLE' | 'OCCUPIED' | 'RESERVED' | 'BLOCKED'
  currentOrder: {
    id:         string
    guestCount: number
    openedAt:   string
    totalItems: number
  } | null
}

export interface BillItemDto {
  productId:   string
  productName: string
  quantity:    number
  unitPrice:   number
  subtotal:    number
  taxAmount:   number
  total:       number
}

export interface OrderBillDto {
  orderId:     string
  tableNumber: string | null
  guestCount:  number
  openedAt:    string
  items:       BillItemDto[]
  subtotal:    number
  taxAmount:   number
  total:       number
}

export interface KdsItemDto {
  productId:   string
  productName: string
  quantity:    number
  modifiers:   string[]
  notes:       string | null
  status:      string
}

export interface KdsComandaDto {
  comandaId:   string
  orderId:     string
  tableNumber: string | null
  sequence:    number
  status:      'PENDING' | 'PREPARING' | 'READY' | 'DELIVERED' | 'CANCELLED'
  items:       KdsItemDto[]
  sentAt:      string
}

// ── Funciones API ─────────────────────────────────────────────────────────────

export function listZones() {
  return apiFetch<{ items: ZoneDto[]; total: number }>('/zones')
}

export function listTables() {
  return apiFetch<{ items: TableDto[]; total: number }>('/tables')
}

export function openOrder(tableId: string, guestCount: number, notes?: string) {
  return apiFetch<{ orderId: string; tableId: string; openedAt: string }>('/orders', {
    method: 'POST',
    body:   JSON.stringify({ tableId, guestCount, notes }),
  })
}

export function addComanda(
  orderId: string,
  items:   { productId: string; quantity: number; notes?: string }[]
) {
  return apiFetch<{ comandaId: string; sequence: number }>(
    `/orders/${orderId}/comandas`,
    { method: 'POST', body: JSON.stringify({ items }) }
  )
}

export function updateComandaStatus(
  comandaId: string,
  status:    'PREPARING' | 'READY' | 'DELIVERED' | 'CANCELLED'
) {
  return apiFetch<void>(`/comandas/${comandaId}/status`, {
    method: 'PATCH',
    body:   JSON.stringify({ status }),
  })
}

export function getOrderBill(orderId: string) {
  return apiFetch<OrderBillDto>(`/orders/${orderId}/bill`)
}

export function closeOrder(orderId: string) {
  return apiFetch<void>(`/orders/${orderId}/close`, { method: 'POST' })
}

export function getActiveKds() {
  return apiFetch<{ items: KdsComandaDto[] }>('/kds/active')
}
