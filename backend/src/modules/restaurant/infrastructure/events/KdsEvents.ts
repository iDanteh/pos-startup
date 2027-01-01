import { EventEmitter } from 'events'

// Singleton en memoria para broadcasting de comandas al KDS.
// Suficiente para MVP (proceso único). Para multi-instancia → Redis Pub/Sub.
export const kdsEvents = new EventEmitter()
kdsEvents.setMaxListeners(100)   // hasta 100 pantallas KDS simultáneas

export interface KdsEventPayload {
  type:        'COMANDA_NEW' | 'COMANDA_STATUS'
  comandaId:   string
  orderId:     string
  tableNumber: string
  sequence:    number
  status:      string
  items?: {
    productName: string
    quantity:    number
    modifiers:   string[]
    notes:       string | null
    status:      string
  }[]
  sentAt: string
}
