import { randomUUID }             from 'crypto'
import { Pool }                   from 'pg'
import { ImportProductsCommand, ImportProductRow } from './ImportProductsCommand'

export interface ImportResult {
  imported: number
  skipped:  number
  errors:   { row: number; name: string; message: string }[]
}

/**
 * ImportProductsHandler
 *
 * Procesa cada fila de forma independiente (no all-or-nothing):
 * una fila inválida no cancela el resto del lote.
 *
 * Por qué no all-or-nothing: el archivo puede tener cientos de filas
 * y un error tipográfico en la fila 150 no debe tirar las 149 anteriores.
 * El usuario puede corregir y re-importar solo las que fallaron.
 *
 * Por qué find-or-create de categorías aquí:
 * Es el único momento en que "escribir" en categorías desde un import
 * tiene sentido. Evita que el usuario tenga que pre-crear todas las categorías
 * antes de importar.
 *
 * Barcode duplicado → skipped (no error): el usuario pudo haber importado
 * antes el mismo CSV o el producto ya existe. No es un error, es un dato.
 */
export class ImportProductsHandler {
  constructor(private pool: Pool) {}

  async execute(cmd: ImportProductsCommand): Promise<ImportResult> {
    const result: ImportResult = { imported: 0, skipped: 0, errors: [] }

    // Cache de categorías: { lowerName → id }
    // Se carga al principio para minimizar round-trips a la DB
    const categoryCache = await this.loadCategoryCache(cmd.tenantId)

    for (let i = 0; i < cmd.rows.length; i++) {
      const row    = cmd.rows[i]
      const rowNum = i + 2   // +2: 1-based + header row

      // ── Validación ─────────────────────────────────────────
      const validationError = this.validate(row)
      if (validationError) {
        result.errors.push({ row: rowNum, name: row.name ?? '', message: validationError })
        continue
      }

      // ── Resolver categoría ─────────────────────────────────
      let categoryId: string | null = null
      if (row.categoryName?.trim()) {
        categoryId = await this.findOrCreateCategory(
          row.categoryName.trim(), cmd.tenantId, categoryCache,
        )
      }

      // ── Insertar producto ──────────────────────────────────
      try {
        const { rowCount } = await this.pool.query(
          `INSERT INTO products
             (id, tenant_id, category_id, name, barcode, price, cost,
              tax_rate, tax_included, track_inventory, min_stock,
              unit, is_active, created_at, updated_at)
           VALUES
             ($1, $2, $3, $4, $5, $6, $7, 0.16, $8, $9, $10,
              'pieza', TRUE, NOW(), NOW())
           ON CONFLICT (tenant_id, barcode)
             WHERE barcode IS NOT NULL
           DO NOTHING`,
          [
            randomUUID(),
            cmd.tenantId,
            categoryId,
            row.name.trim(),
            row.barcode?.trim() || null,
            row.price,
            row.cost ?? 0,
            row.taxIncluded  ?? true,
            row.trackInventory ?? false,
            row.minStock ?? 0,
          ],
        )

        if ((rowCount ?? 0) === 0) {
          result.skipped++
        } else {
          result.imported++
        }
      } catch (e) {
        result.errors.push({ row: rowNum, name: row.name, message: 'Error al guardar en base de datos' })
        console.error(`[ImportProducts] row ${rowNum}:`, e)
      }
    }

    return result
  }

  // ── Privados ────────────────────────────────────────────────────────────

  private validate(row: ImportProductRow): string | null {
    if (!row.name?.trim())    return 'El nombre es requerido'
    if (!row.price && row.price !== 0) return 'El precio es requerido'
    if (isNaN(row.price))     return 'El precio debe ser un número'
    if (row.price <= 0)       return 'El precio debe ser mayor a 0'
    if (row.cost != null && isNaN(row.cost))       return 'El costo debe ser un número'
    if (row.minStock != null && isNaN(row.minStock)) return 'El stock mínimo debe ser un número'
    return null
  }

  private async loadCategoryCache(tenantId: string): Promise<Map<string, string>> {
    const { rows } = await this.pool.query(
      `SELECT id, LOWER(name) AS lower_name FROM categories WHERE tenant_id = $1 AND is_active = TRUE`,
      [tenantId],
    )
    return new Map(rows.map((r: { id: string; lower_name: string }) => [r.lower_name, r.id]))
  }

  private async findOrCreateCategory(
    name:          string,
    tenantId:      string,
    cache:         Map<string, string>,
  ): Promise<string> {
    const key = name.toLowerCase()
    if (cache.has(key)) return cache.get(key)!

    // find-or-create atómico
    const { rows } = await this.pool.query(
      `INSERT INTO categories (id, tenant_id, name, is_active, created_at)
       VALUES ($1, $2, $3, TRUE, NOW())
       ON CONFLICT (tenant_id, name) DO UPDATE SET is_active = TRUE
       RETURNING id`,
      [randomUUID(), tenantId, name],
    )

    const id = rows[0].id as string
    cache.set(key, id)
    return id
  }
}
