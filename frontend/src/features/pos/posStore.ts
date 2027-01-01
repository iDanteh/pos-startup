import { create } from 'zustand'

export interface TicketItem {
  productId:   string
  name:        string
  price:       number
  taxRate:     number
  taxIncluded: boolean
  quantity:    number
}

interface PosState {
  sessionId:   string | null
  terminalId:  string
  items:       TicketItem[]
  setSession:  (id: string) => void
  addItem:     (item: Omit<TicketItem, 'quantity'>) => void
  incrementItem: (productId: string) => void
  decrementItem: (productId: string) => void
  removeItem:  (productId: string) => void
  clearTicket: () => void
}

export const usePosStore = create<PosState>((set) => ({
  sessionId:  null,
  terminalId: 'CAJA-01',
  items:      [],

  setSession: (id) => set({ sessionId: id }),

  addItem(newItem) {
    set(state => {
      const existing = state.items.find(i => i.productId === newItem.productId)
      if (existing) {
        return {
          items: state.items.map(i =>
            i.productId === newItem.productId
              ? { ...i, quantity: i.quantity + 1 }
              : i
          ),
        }
      }
      return { items: [...state.items, { ...newItem, quantity: 1 }] }
    })
  },

  incrementItem(productId) {
    set(state => ({
      items: state.items.map(i =>
        i.productId === productId ? { ...i, quantity: i.quantity + 1 } : i
      ),
    }))
  },

  decrementItem(productId) {
    set(state => ({
      items: state.items
        .map(i => i.productId === productId ? { ...i, quantity: i.quantity - 1 } : i)
        .filter(i => i.quantity > 0),
    }))
  },

  removeItem(productId) {
    set(state => ({ items: state.items.filter(i => i.productId !== productId) }))
  },

  clearTicket: () => set({ items: [] }),
}))

/** Calcula los totales del ticket igual que el backend */
export function calcTicketTotals(items: TicketItem[]) {
  let subtotal = 0, taxAmount = 0

  for (const item of items) {
    const gross = item.price * item.quantity
    if (item.taxIncluded) {
      const base = gross / (1 + item.taxRate)
      subtotal  += base
      taxAmount += gross - base
    } else {
      subtotal  += gross
      taxAmount += gross * item.taxRate
    }
  }

  return {
    subtotal:  Math.round(subtotal  * 100) / 100,
    taxAmount: Math.round(taxAmount * 100) / 100,
    total:     Math.round((subtotal + taxAmount) * 100) / 100,
  }
}
