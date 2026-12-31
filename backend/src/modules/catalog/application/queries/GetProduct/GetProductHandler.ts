import { Pool              } from 'pg'
import { ProductResponseDto } from '../../dtos/ProductDtos'

export class GetProductHandler {
  constructor(private pool: Pool) {}

  async execute(id: string, tenantId: string): Promise<ProductResponseDto | null> {
    const { rows } = await this.pool.query(
      `SELECT p.id, p.category_id, p.sku, p.barcode, p.name, p.description, p.unit,
              p.price::float, p.cost::float, p.tax_rate::float,
              p.tax_included, p.track_inventory, p.min_stock::float,
              p.image_url, p.is_active, p.created_at
       FROM products p
       WHERE p.id = $1 AND p.tenant_id = $2 AND p.is_active = TRUE`,
      [id, tenantId]
    )

    if (!rows[0]) return null

    const r = rows[0]
    return {
      id:             r.id,
      categoryId:     r.category_id   ?? null,
      sku:            r.sku           ?? null,
      barcode:        r.barcode       ?? null,
      name:           r.name,
      description:    r.description   ?? null,
      unit:           r.unit,
      price:          r.price,
      cost:           r.cost,
      margin:         r.price > 0 ? Math.round((r.price - r.cost) / r.price * 10000) / 100 : 0,
      taxRate:        r.tax_rate,
      taxIncluded:    r.tax_included,
      trackInventory: r.track_inventory,
      minStock:       r.min_stock     ?? null,
      imageUrl:       r.image_url     ?? null,
      isActive:       r.is_active,
      createdAt:      r.created_at,
    }
  }
}
