// CONTRATO — Restaurant Module
// Implementar en: src/modules/restaurant/infrastructure/repositories/TableRepository.ts

export interface TableRecord {
  id:             string
  tenantId:       string
  zoneId:         string | null
  number:         string
  capacity:       number
  status:         'AVAILABLE' | 'OCCUPIED' | 'RESERVED' | 'CLEANING'
  currentOrderId: string | null
}

export interface OrderRecord {
  id:         string
  tenantId:   string
  tableId:    string
  waiterId:   string
  status:     'TAKING' | 'SENT' | 'PARTIAL' | 'READY' | 'BILLED' | 'CLOSED'
  guestCount: number
  notes:      string | null
  openedAt:   Date
  closedAt:   Date | null
}

export interface ComandaRecord {
  id:        string
  tenantId:  string
  orderId:   string
  status:    'PENDING' | 'SENT' | 'PREPARING' | 'READY' | 'DELIVERED'
  sequence:  number
  sentAt:    Date | null
  readyAt:   Date | null
  items: {
    productId:   string
    productName: string
    quantity:    number
    modifiers:   { name: string; priceAdjustment: number }[]
    notes:       string | null
    status:      string
  }[]
}

export interface ITableRepository {
  findAll(tenantId: string): Promise<TableRecord[]>
  findById(id: string, tenantId: string): Promise<TableRecord | null>
  updateStatus(id: string, tenantId: string, status: TableRecord['status'], orderId?: string): Promise<void>
}

export interface IOrderRepository {
  findById(id: string, tenantId: string): Promise<OrderRecord | null>
  findOpenByTable(tableId: string, tenantId: string): Promise<OrderRecord | null>
  save(order: OrderRecord): Promise<void>
}

export interface IComandaRepository {
  findByOrder(orderId: string, tenantId: string): Promise<ComandaRecord[]>
  save(comanda: ComandaRecord): Promise<void>
  updateStatus(id: string, tenantId: string, status: ComandaRecord['status']): Promise<void>
}
