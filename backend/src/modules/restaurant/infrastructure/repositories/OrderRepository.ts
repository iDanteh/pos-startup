import { Pool } from 'pg'
import { IOrderRepository, OrderRecord } from '../../domain/repositories/ITableRepository'

export class OrderRepository implements IOrderRepository {
  constructor(private pool: Pool) {}

  async findById(id: string, tenantId: string): Promise<OrderRecord | null> {
    const { rows } = await this.pool.query(
      `SELECT id, tenant_id, table_id, waiter_id, status,
              guest_count, notes, opened_at, closed_at
       FROM orders
       WHERE id = $1 AND tenant_id = $2`,
      [id, tenantId]
    )
    return rows.length ? this.mapRow(rows[0]) : null
  }

  async findOpenByTable(tableId: string, tenantId: string): Promise<OrderRecord | null> {
    const { rows } = await this.pool.query(
      `SELECT id, tenant_id, table_id, waiter_id, status,
              guest_count, notes, opened_at, closed_at
       FROM orders
       WHERE table_id = $1 AND tenant_id = $2 AND status = 'OPEN'
       LIMIT 1`,
      [tableId, tenantId]
    )
    return rows.length ? this.mapRow(rows[0]) : null
  }

  async create(data: Omit<OrderRecord, 'closedAt' | 'openedAt'>): Promise<OrderRecord> {
    const { rows } = await this.pool.query(
      `INSERT INTO orders (id, tenant_id, table_id, waiter_id, status, guest_count, notes)
       VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6)
       RETURNING id, tenant_id, table_id, waiter_id, status, guest_count, notes, opened_at, closed_at`,
      [data.tenantId, data.tableId ?? null, data.waiterId ?? null,
       data.status, data.guestCount, data.notes ?? null]
    )
    return this.mapRow(rows[0])
  }

  async updateStatus(id: string, tenantId: string, status: OrderRecord['status']): Promise<void> {
    await this.pool.query(
      `UPDATE orders
       SET status    = $1,
           closed_at = CASE WHEN $4 IN ('CLOSED','CANCELLED') THEN NOW() ELSE closed_at END
       WHERE id = $2 AND tenant_id = $3`,
      [status, id, tenantId, status]
    )
  }

  private mapRow(r: Record<string, unknown>): OrderRecord {
    return {
      id:         r.id         as string,
      tenantId:   r.tenant_id  as string,
      tableId:    r.table_id   as string | null,
      waiterId:   r.waiter_id  as string | null,
      status:     r.status     as OrderRecord['status'],
      guestCount: r.guest_count as number,
      notes:      r.notes      as string | null,
      openedAt:   r.opened_at  as Date,
      closedAt:   r.closed_at  as Date | null,
    }
  }
}
