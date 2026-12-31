import { Result, ok, err } from '../../../../../shared/domain/Result'
import { AppError         } from '../../../../../shared/domain/Result'
import { IProductRepository } from '../../../domain/repositories/IProductRepository'
import { UpdateProductCommand } from './UpdateProductCommand'

export class UpdateProductHandler {
  constructor(private productRepo: IProductRepository) {}

  async execute(cmd: UpdateProductCommand): Promise<Result<void, AppError>> {

    const existing = await this.productRepo.findById(cmd.id, cmd.tenantId)
    if (!existing) {
      return err({ code: 'PRODUCT_NOT_FOUND', message: 'Producto no encontrado' })
    }

    // Si cambia el barcode, verificar unicidad
    if (cmd.barcode !== undefined && cmd.barcode !== existing.barcode) {
      const conflict = await this.productRepo.findByBarcode(cmd.barcode!, cmd.tenantId)
      if (conflict && conflict.id !== cmd.id) {
        return err({ code: 'CONFLICT', message: `El código de barras "${cmd.barcode}" ya está en uso` })
      }
    }

    // Merge: solo sobreescribir los campos que vienen en el comando
    const updated = {
      ...existing,
      ...(cmd.categoryId     !== undefined && { categoryId:     cmd.categoryId }),
      ...(cmd.sku            !== undefined && { sku:            cmd.sku }),
      ...(cmd.barcode        !== undefined && { barcode:        cmd.barcode }),
      ...(cmd.name           !== undefined && { name:           cmd.name }),
      ...(cmd.description    !== undefined && { description:    cmd.description }),
      ...(cmd.unit           !== undefined && { unit:           cmd.unit }),
      ...(cmd.price          !== undefined && { price:          cmd.price }),
      ...(cmd.cost           !== undefined && { cost:           cmd.cost }),
      ...(cmd.taxRate        !== undefined && { taxRate:        cmd.taxRate }),
      ...(cmd.taxIncluded    !== undefined && { taxIncluded:    cmd.taxIncluded }),
      ...(cmd.trackInventory !== undefined && { trackInventory: cmd.trackInventory }),
      ...(cmd.minStock       !== undefined && { minStock:       cmd.minStock }),
      ...(cmd.imageUrl       !== undefined && { imageUrl:       cmd.imageUrl }),
      ...(cmd.isActive       !== undefined && { isActive:       cmd.isActive }),
      updatedAt: new Date(),
    }

    await this.productRepo.save(updated)
    return ok(undefined)
  }
}
