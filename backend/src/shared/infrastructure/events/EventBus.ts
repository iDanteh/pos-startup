import { DomainEvent } from '../../domain/DomainEvent'

type EventHandler<T extends DomainEvent = DomainEvent> = (event: T) => Promise<void>

// EventBus en memoria — suficiente para MVP.
// Para escalar: swap por Redis Pub/Sub o RabbitMQ implementando la misma interfaz.

class InMemoryEventBus {
  private handlers = new Map<string, EventHandler[]>()

  subscribe<T extends DomainEvent>(eventName: string, handler: EventHandler<T>): void {
    const existing = this.handlers.get(eventName) ?? []
    this.handlers.set(eventName, [...existing, handler as EventHandler])
  }

  async publish(events: ReadonlyArray<DomainEvent>): Promise<void> {
    for (const event of events) {
      const handlers = this.handlers.get(event.eventName) ?? []
      // Ejecuta handlers en paralelo — si uno falla, loggea pero no revienta la transacción
      const results = await Promise.allSettled(handlers.map(h => h(event)))
      results.forEach((result, i) => {
        if (result.status === 'rejected') {
          console.error(`[EventBus] Handler ${i} failed for ${event.eventName}:`, result.reason)
        }
      })
    }
  }
}

// Singleton — toda la app usa el mismo bus
export const eventBus = new InMemoryEventBus()
