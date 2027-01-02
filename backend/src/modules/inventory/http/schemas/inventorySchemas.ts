import { z } from 'zod'

export const AdjustStockSchema = z.object({
  productId:   z.string().uuid({ message: 'productId debe ser un UUID válido' }),
  warehouseId: z.string().uuid({ message: 'warehouseId debe ser un UUID válido' }),
  newQuantity: z.number().min(0, 'La cantidad no puede ser negativa'),
  type:        z.enum(['ADJUSTMENT', 'PURCHASE', 'INITIAL']).optional(),
  unitCost:    z.number().min(0).optional(),
  notes:       z.string().max(500).optional(),
})

export const ListStockSchema = z.object({
  warehouseId:  z.string().uuid().optional(),
  belowMinOnly: z.coerce.boolean().optional().default(false),
})

export type AdjustStockInput = z.infer<typeof AdjustStockSchema>
export type ListStockInput   = z.infer<typeof ListStockSchema>
