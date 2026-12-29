import { randomUUID } from 'crypto'

export interface DomainEvent {
  readonly eventId:    string
  readonly eventName:  string
  readonly tenantId:   string
  readonly occurredAt: Date
}

// Clase base para crear eventos fácilmente
export abstract class BaseDomainEvent implements DomainEvent {
  readonly eventId:    string
  readonly occurredAt: Date

  constructor(
    readonly eventName: string,
    readonly tenantId:  string,
  ) {
    this.eventId    = randomUUID()
    this.occurredAt = new Date()
  }
}
