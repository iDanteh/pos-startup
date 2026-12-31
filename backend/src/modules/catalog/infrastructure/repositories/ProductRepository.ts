import { Pool                                     } from 'pg'
import { IProductRepository, ProductSnapshot       } from '../../domain/repositories/IProductRepository'

export class ProductRepository implements IProductRepository {
  constructor(private pool: Pool) {}

  async findById(id: string, tenantId: string): Promise<ProductSnapshot | null> {
    const { rows } = await this.pool.query(
      `SELECT id, tenant_id, category_id, sku, barcode, name, description,
              unit, price, cost, tax_rate, tax_included, track_inventory,
              min_stock, image_url, is_active, created_at, updated_at
       FROM products
       WHERE id = $1 AND tenant_id = $2`,
      [id, tenantId]
    )
    return rows[0] ? this.toSnapshot(rows[0]) : null
  }

  async findByBarcode(barcode: string, tenantId: string): Promise<ProductSnapshot | null> {
    const { rows } = await this.pool.query(
      `SELECT id, tenant_id, category_id, sku, barcode, name, description,
              unit, price, cost, tax_rate, tax_included, track_inventory,
              min_stock, image_url, is_active, created_at, updated_at
       FROM products
       WHERE barcode = $1 AND tenant_id = $2 AND is_active = TRUE`,
      [barcode, tenantId]
    )
    return rows[0] ? this.toSnapshot(rows[0]) : null
  }

  async findByCategory(categoryId: string, tenantId: string): Promise<ProductSnapshot[]> {
    const { rows } = await this.pool.query(
      `SELECT id, tenant_id, category_id, sku, barcode, name, description,
              unit, price, cost, tax_rate, tax_included, track_inventory,
              min_stock, image_url, is_active, created_at, updated_at
       FROM products
       WHERE category_id = $1 AND tenant_id = $2 AND is_active = TRUE
       ORDER BY name ASC`,
      [categoryId, tenantId]
    )
    return rows.map(row => this.toSnapshot(row))
  }

  async search(query: string, tenantId: string, limit = 20): Promise<ProductSnapshot[]> {
    const { rows } = await this.pool.query(
      `SELECT id, tenant_id, category_id, sku, barcode, name, description,
              unit, price, cost, tax_rate, tax_included, track_inventory,
              min_stock, image_url, is_active, created_at, updated_at
       FROM products
       WHERE tenant_id = $1 AND is_active = TRUE
         AND (name ILIKE $2 OR sku ILIKE $2 OR barcode = $3)
       ORDER BY name ASC
       LIMIT $4`,
      [tenantId, `%${query}%`, query, limit]
    )
    return rows.map(row => this.toSnapshot(row))
  }

  async save(p: ProductSnapshot): Promise<void> {
    await this.pool.query(
      `INSERT INTO products (id, tenant_id, category_id, sku, barcode, name, description,
                             unit, price, cost, tax_rate, tax_included, track_inventory,
                             min_stock, image_url, is_active, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,NOW())
       ON CONFLICT (id) DO UPDATE SET
         category_id     = EXCLUDED.category_id,
         sku             = EXCLUDED.sku,
         barcode         = EXCLUDED.barcode,
         name            = EXCLUDED.name,
         description     = EXCLUDED.description,
         unit            = EXCLUDED.unit,
         price           = EXCLUDED.price,
         cost            = EXCLUDED.cost,
         tax_rate        = EXCLUDED.tax_rate,
         tax_included    = EXCLUDED.tax_included,
         track_inventory = EXCLUDED.track_inventory,
         min_stock       = EXCLUDED.min_stock,
         image_url       = EXCLUDED.image_url,
         is_active       = EXCLUDED.is_active,
         updated_at      = NOW()`,
      [
        p.id, p.tenantId, p.categoryId ?? null, p.sku ?? null, p.barcode ?? null,
        p.name, p.description ?? null, p.unit, p.price, p.cost,
        p.taxRate, p.taxIncluded, p.trackInventory,
        p.minStock ?? null, p.imageUrl ?? null, p.isActive, p.createdAt,
      ]
    )
  }

  async softDelete(id: string, tenantId: string): Promise<void> {
    await this.pool.query(
      `UPDATE products SET is_active = FALSE, updated_at = NOW()
       WHERE id = $1 AND tenant_id = $2`,
      [id, tenantId]
    )
  }

  private toSnapshot(row: Record<string, unknown>): ProductSnapshot {
    return {
      id:             row['id']              as string,
      tenantId:       row['tenant_id']       as string,
      categoryId:     (row['category_id']    as string | null) ?? null,
      sku:            (row['sku']            as string | null) ?? null,
      barcode:        (row['barcode']        as string | null) ?? null,
      name:           row['name']            as string,
      description:    (row['description']    as string | null) ?? null,
      unit:           row['unit']            as string,
      price:          parseFloat(row['price'] as string),
      cost:           parseFloat(row['cost']  as string),
      taxRate:        parseFloat(row['tax_rate'] as string),
      taxIncluded:    row['tax_included']    as boolean,
      trackInventory: row['track_inventory'] as boolean,
      minStock:       row['min_stock'] != null ? parseFloat(row['min_stock'] as string) : null,
      imageUrl:       (row['image_url']      as string | null) ?? null,
      isActive:       row['is_active']       as boolean,
      createdAt:      row['created_at']      as Date,
      updatedAt:      row['updated_at']      as Date,
    }
  }
}
