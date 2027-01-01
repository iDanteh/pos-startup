// CONTRATO — Restaurant Module
// Tipos planos (snapshots) que espeja exactamente las columnas del schema.

export interface ZoneRecord {
  id:        string
  tenantId:  string
  name:      string
  isActive:  boolean
  createdAt: Date
}

export interface TableRecord {
  id:             string
  tenantId:       string
  zoneId:         string | null
  number:         string          // almacenado como INTEGER, convertido a string en repo
  capacity:       number
  status:         'AVAILABLE' | 'OCCUPIED' | 'RESERVED' | 'BLOCKED'
  currentOrderId: string | null
  isActive:       boolean
}

export interface OrderRecord {
  id:         string
  tenantId:   string
  tableId:    string | null
  waiterId:   string | null
  status:     'OPEN' | 'CLOSED' | 'CANCELLED'
  guestCount: number
  notes:      string | null
  openedAt:   Date
  closedAt:   Date | null
}

export interface ComandaRecord {
  id:        string
  tenantId:  string
  orderId:   string
  status:    'PENDING' | 'PREPARING' | 'READY' | 'DELIVERED' | 'CANCELLED'
  sequence:  number
  sentAt:    Date
  readyAt:   Date | null
}

export interface ComandaItemRecord {
  id:          string
  comandaId:   string
  productId:   string
  quantity:    number
  modifiers:   { name: string; priceAdjustment: number }[]
  notes:       string | null
  status:      'PENDING' | 'PREPARING' | 'READY' | 'DELIVERED' | 'CANCELLED'
  createdAt:   Date
}

export interface ITableRepository {
  listZones(tenantId: string): Promise<ZoneRecord[]>
  findAll(tenantId: string): Promise<TableRecord[]>
  findById(id: string, tenantId: string): Promise<TableRecord | null>
  updateStatus(
    id:       string,
    tenantId: string,
    status:   TableRecord['status'],
    orderId?: string | null
  ): Promise<void>
}

export interface IOrderRepository {
  findById(id: string, tenantId: string): Promise<OrderRecord | null>
  findOpenByTable(tableId: string, tenantId: string): Promise<OrderRecord | null>
  create(order: Omit<OrderRecord, 'closedAt' | 'openedAt'>): Promise<OrderRecord>
  updateStatus(id: string, tenantId: string, status: OrderRecord['status']): Promise<void>
}

export interface IComandaRepository {
  findByOrder(orderId: string, tenantId: string): Promise<(ComandaRecord & { items: ComandaItemRecord[] })[]>
  nextSequence(orderId: string): Promise<number>
  create(
    comanda: Omit<ComandaRecord, 'sentAt' | 'readyAt'>,
    items:   Omit<ComandaItemRecord, 'id' | 'createdAt'>[]
  ): Promise<ComandaRecord>
  updateStatus(id: string, tenantId: string, status: ComandaRecord['status']): Promise<void>
}
