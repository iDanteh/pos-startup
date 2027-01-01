import { z } from 'zod'

export const OpenSessionSchema = z.object({
  terminalId:  z.string().min(1).max(50),
  openingCash: z.number().min(0),
})

export const CloseSessionSchema = z.object({
  closingCash: z.number().min(0),
})

const PaymentSchema = z.object({
  method: z.enum(['CASH', 'CARD_CREDIT', 'CARD_DEBIT', 'TRANSFER', 'QR', 'VOUCHER']),
  amount: z.number().positive('El monto del pago debe ser positivo'),
  cashTendered: z.number().positive().optional(),
  reference:    z.string().max(100).optional(),
})

const SaleItemSchema = z.object({
  productId:      z.string().uuid(),
  quantity:       z.number().positive('La cantidad debe ser mayor a 0'),
  discountType:   z.enum(['PERCENTAGE', 'FIXED']).optional(),
  discountValue:  z.number().min(0).optional(),
  notes:          z.string().max(200).optional(),
})

export const CreateSaleSchema = z.object({
  cashSessionId: z.string().uuid(),
  items:         z.array(SaleItemSchema).min(1, 'La venta debe tener al menos un ítem'),
  payments:      z.array(PaymentSchema).min(1, 'La venta debe tener al menos un pago'),
  notes:         z.string().max(500).optional(),
})

export const ListSalesSchema = z.object({
  cashSessionId: z.string().uuid().optional(),
  page:          z.coerce.number().int().min(1).optional().default(1),
  limit:         z.coerce.number().int().min(1).max(100).optional().default(50),
})

export const CurrentSessionSchema = z.object({
  terminalId: z.string().min(1),
})
