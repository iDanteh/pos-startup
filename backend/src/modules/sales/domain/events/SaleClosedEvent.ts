import { BaseDomainEvent } from '../../../../shared/domain/DomainEvent'

export interface SaleClosedPayload {
  saleId:     string
  userId:     string
  subtotal:   number
  taxAmount:  number
  total:      number
  cogsTotal:  number   // costo de ventas = sum(unit_cost * qty)
  payments:   { method: string; amount: number }[]
}

export class SaleClosedEvent extends BaseDomainEvent {
  static readonly EVENT_NAME = 'sale.closed'

  constructor(
    tenantId: string,
    readonly payload: SaleClosedPayload,
  ) {
    super(SaleClosedEvent.EVENT_NAME, tenantId)
  }
}
