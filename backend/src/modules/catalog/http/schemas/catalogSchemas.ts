import { z } from 'zod'

export const CreateProductSchema = z.object({
  categoryId:     z.string().uuid().optional(),
  sku:            z.string().max(100).optional(),
  barcode:        z.string().max(100).optional(),
  name:           z.string().min(1).max(200),
  description:    z.string().optional(),
  unit:           z.enum(['PIECE', 'KG', 'GRAM', 'LITER', 'ML', 'BOX', 'PACK']),
  price:          z.number().min(0),
  cost:           z.number().min(0),
  taxRate:        z.number().min(0).max(1).default(0.16),
  taxIncluded:    z.boolean().default(true),
  trackInventory: z.boolean().default(true),
  minStock:       z.number().min(0).optional(),
  imageUrl:       z.string().url().optional(),
})

export const UpdateProductSchema = CreateProductSchema.partial().extend({
  isActive: z.boolean().optional(),
})

export const CreateCategorySchema = z.object({
  name:       z.string().min(1).max(100),
  parentId:   z.string().uuid().optional(),
  sortOrder:  z.number().int().min(0).default(0),
})

export const ListProductsSchema = z.object({
  search:     z.string().optional(),
  categoryId: z.string().uuid().optional(),
  page:       z.coerce.number().int().min(1).default(1),
  limit:      z.coerce.number().int().min(1).max(100).default(50),
})

export type CreateProductInput  = z.infer<typeof CreateProductSchema>
export type UpdateProductInput  = z.infer<typeof UpdateProductSchema>
export type CreateCategoryInput = z.infer<typeof CreateCategorySchema>
export type ListProductsInput   = z.infer<typeof ListProductsSchema>
