import { Result, ok, err } from '../../../../../shared/domain/Result'
import { AppError         } from '../../../../../shared/domain/Result'
import { IProductRepository } from '../../../domain/repositories/IProductRepository'

export class DeleteProductHandler {
  constructor(private productRepo: IProductRepository) {}

  async execute(id: string, tenantId: string): Promise<Result<void, AppError>> {
    const existing = await this.productRepo.findById(id, tenantId)
    if (!existing) {
      return err({ code: 'PRODUCT_NOT_FOUND', message: 'Producto no encontrado' })
    }

    // Soft delete — el historial de ventas y movimientos de inventario
    // referencia este producto, por eso nunca se borra físicamente.
    await this.productRepo.softDelete(id, tenantId)
    return ok(undefined)
  }
}
