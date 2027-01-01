import { Pool } from 'pg'
import {
  ITableRepository,
  ZoneRecord,
  TableRecord,
} from '../../domain/repositories/ITableRepository'

export class TableRepository implements ITableRepository {
  constructor(private pool: Pool) {}

  async listZones(tenantId: string): Promise<ZoneRecord[]> {
    const { rows } = await this.pool.query(
      `SELECT id, tenant_id, name, is_active, created_at
       FROM zones
       WHERE tenant_id = $1 AND is_active = TRUE
       ORDER BY name ASC`,
      [tenantId]
    )
    return rows.map(r => ({
      id:        r.id,
      tenantId:  r.tenant_id,
      name:      r.name,
      isActive:  r.is_active,
      createdAt: r.created_at,
    }))
  }

  async findAll(tenantId: string): Promise<TableRecord[]> {
    const { rows } = await this.pool.query(
      `SELECT id, tenant_id, zone_id, number::text AS number,
              capacity, status, current_order_id, is_active
       FROM restaurant_tables
       WHERE tenant_id = $1 AND is_active = TRUE
       ORDER BY number::integer ASC`,
      [tenantId]
    )
    return rows.map(this.mapRow)
  }

  async findById(id: string, tenantId: string): Promise<TableRecord | null> {
    const { rows } = await this.pool.query(
      `SELECT id, tenant_id, zone_id, number::text AS number,
              capacity, status, current_order_id, is_active
       FROM restaurant_tables
       WHERE id = $1 AND tenant_id = $2`,
      [id, tenantId]
    )
    return rows.length ? this.mapRow(rows[0]) : null
  }

  async updateStatus(
    id:       string,
    tenantId: string,
    status:   TableRecord['status'],
    orderId?: string | null
  ): Promise<void> {
    await this.pool.query(
      `UPDATE restaurant_tables
       SET status = $1, current_order_id = $2
       WHERE id = $3 AND tenant_id = $4`,
      [status, orderId ?? null, id, tenantId]
    )
  }

  private mapRow(r: Record<string, unknown>): TableRecord {
    return {
      id:             r.id             as string,
      tenantId:       r.tenant_id      as string,
      zoneId:         r.zone_id        as string | null,
      number:         r.number         as string,
      capacity:       r.capacity       as number,
      status:         r.status         as TableRecord['status'],
      currentOrderId: r.current_order_id as string | null,
      isActive:       r.is_active      as boolean,
    }
  }
}
