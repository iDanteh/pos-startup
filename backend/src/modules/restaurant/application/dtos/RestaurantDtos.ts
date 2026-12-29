// DTOs de entrada y salida para el módulo Restaurant

// ── Entrada ──────────────────────────────────────────────────
export interface OpenTableDto {
  tableId:    string
  guestCount: number
  notes?:     string
}

export interface AddComandaDto {
  orderId: string
  items: {
    productId:  string
    quantity:   number
    modifiers?: { modifierOptionId: string }[]
    notes?:     string
  }[]
}

export interface UpdateComandaItemStatusDto {
  status: 'PREPARING' | 'READY' | 'DELIVERED' | 'CANCELLED'
}

// ── Salida ───────────────────────────────────────────────────
export interface TableStatusResponseDto {
  id:          string
  number:      string
  zone:        string | null
  capacity:    number
  status:      string
  currentOrder: {
    id:         string
    guestCount: number
    openedAt:   string
    totalItems: number
  } | null
}

export interface KitchenDisplayDto {
  comandaId: string
  tableNumber: string
  sequence:  number
  items: {
    productName: string
    quantity:    number
    modifiers:   string[]
    notes:       string | null
    status:      string
  }[]
  sentAt: string
}
