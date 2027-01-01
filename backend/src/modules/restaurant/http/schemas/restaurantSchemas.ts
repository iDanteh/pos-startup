import { z } from 'zod'

export const OpenTableSchema = z.object({
  tableId:    z.string().uuid(),
  guestCount: z.number().int().min(1).max(50),
  notes:      z.string().max(500).optional(),
})

export const AddComandaSchema = z.object({
  items: z.array(z.object({
    productId: z.string().uuid(),
    quantity:  z.number().int().min(1).max(99),
    modifiers: z.array(z.object({
      name:           z.string().max(100),
      priceAdjustment: z.number(),
    })).optional(),
    notes: z.string().max(300).optional(),
  })).min(1),
})

export const UpdateComandaStatusSchema = z.object({
  status: z.enum(['PREPARING', 'READY', 'DELIVERED', 'CANCELLED']),
})
