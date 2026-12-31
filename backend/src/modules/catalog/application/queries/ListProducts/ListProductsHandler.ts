import { Pool            } from 'pg'
import { ProductResponseDto } from '../../dtos/ProductDtos'

export interface ListProductsQuery {
  tenantId:    string
  search?:     string
  categoryId?: string
  page?:       number
  limit?:      number
}

/**
 * Por qué las queries van directo a la DB (sin pasar por el repositorio):
 *   - CQRS: las lecturas no necesitan reconstituir entidades de dominio.
 *   - Evita el overhead de mapear row → entity → DTO cuando solo
 *     necesitamos proyecciones planas para la UI.
 *   - Permite optimizar cada query de forma independiente (JOIN, paginación,
 *     ORDER BY) sin contaminar el modelo de dominio.
 */
export class ListProductsHandler {
  constructor(private pool: Pool) {}

  async execute(query: ListProductsQuery): Promise<{ items: ProductResponseDto[]; total: number }> {
    const page  = Math.max(1, query.page  ?? 1)
    const limit = Math.min(100, query.limit ?? 50)
    const offset = (page - 1) * limit

    const conditions: string[] = ['p.tenant_id = $1', 'p.is_active = TRUE']
    const params: unknown[]    = [query.tenantId]

    if (query.search) {
      params.push(`%${query.search}%`)
      conditions.push(`(p.name ILIKE $${params.length} OR p.sku ILIKE $${params.length} OR p.barcode = $${params.length})`)
    }

    if (query.categoryId) {
      params.push(query.categoryId)
      conditions.push(`p.category_id = $${params.length}`)
    }

    const where = conditions.join(' AND ')

    // Conteo total para paginación
    const countResult = await this.pool.query(
      `SELECT COUNT(*) FROM products p WHERE ${where}`,
      params
    )
    const total = parseInt(countResult.rows[0].count, 10)

    // Datos paginados con JOIN a categoría para devolver el nombre
    const { rows } = await this.pool.query(
      `SELECT p.id, p.category_id, c.name AS category_name,
              p.sku, p.barcode, p.name, p.description, p.unit,
              p.price::float, p.cost::float, p.tax_rate::float,
              p.tax_included, p.track_inventory, p.min_stock::float,
              p.image_url, p.is_active, p.created_at
       FROM products p
       LEFT JOIN product_categories c ON c.id = p.category_id
       WHERE ${where}
       ORDER BY p.name ASC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    )

    const items: ProductResponseDto[] = rows.map(r => ({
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
    }))

    return { items, total }
  }
}
