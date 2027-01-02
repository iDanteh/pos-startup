import { BaseDomainEvent } from '../../../../shared/domain/DomainEvent'

export interface SaleVoidedPayload {
  saleId:    string
  userId:    string
  subtotal:  number
  taxAmount: number
  total:     number
  cogsTotal: number
}

export class SaleVoidedEvent extends BaseDomainEvent {
  static readonly EVENT_NAME = 'sale.voided'

  constructor(
    tenantId: string,
    readonly payload: SaleVoidedPayload,
  ) {
    super(SaleVoidedEvent.EVENT_NAME, tenantId)
  }
}
