import { randomUUID                       } from 'crypto'
import { Result, ok, err                  } from '../../../../../shared/domain/Result'
import { AppError                         } from '../../../../../shared/domain/Result'
import { IProductRepository, ProductSnapshot } from '../../../domain/repositories/IProductRepository'
import { CreateProductCommand             } from './CreateProductCommand'

export class CreateProductHandler {
  constructor(private productRepo: IProductRepository) {}

  async execute(cmd: CreateProductCommand): Promise<Result<{ productId: string }, AppError>> {

    // Validar unicidad de barcode (si se provee)
    if (cmd.barcode) {
      const existing = await this.productRepo.findByBarcode(cmd.barcode, cmd.tenantId)
      if (existing) {
        return err({ code: 'CONFLICT', message: `El código de barras "${cmd.barcode}" ya está en uso` })
      }
    }

    const now = new Date()
    const product: ProductSnapshot = {
      id:             randomUUID(),
      tenantId:       cmd.tenantId,
      categoryId:     cmd.categoryId   ?? null,
      sku:            cmd.sku          ?? null,
      barcode:        cmd.barcode      ?? null,
      name:           cmd.name,
      description:    cmd.description  ?? null,
      unit:           cmd.unit,
      price:          cmd.price,
      cost:           cmd.cost,
      taxRate:        cmd.taxRate,
      taxIncluded:    cmd.taxIncluded,
      trackInventory: cmd.trackInventory,
      minStock:       cmd.minStock     ?? null,
      imageUrl:       cmd.imageUrl     ?? null,
      isActive:       true,
      createdAt:      now,
      updatedAt:      now,
    }

    await this.productRepo.save(product)

    return ok({ productId: product.id })
  }
}
