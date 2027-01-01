import { Pool } from 'pg'
import {
  IComandaRepository,
  ComandaRecord,
  ComandaItemRecord,
} from '../../domain/repositories/ITableRepository'

export class ComandaRepository implements IComandaRepository {
  constructor(private pool: Pool) {}

  async findByOrder(
    orderId:  string,
    tenantId: string
  ): Promise<(ComandaRecord & { items: ComandaItemRecord[] })[]> {
    const { rows: cRows } = await this.pool.query(
      `SELECT id, tenant_id, order_id, status, sequence, sent_at, ready_at
       FROM comandas
       WHERE order_id = $1 AND tenant_id = $2
       ORDER BY sequence ASC`,
      [orderId, tenantId]
    )
    if (!cRows.length) return []

    const comandaIds = cRows.map(r => r.id)
    const { rows: iRows } = await this.pool.query(
      `SELECT id, comanda_id, product_id, quantity, modifiers, notes, status, created_at
       FROM comanda_items
       WHERE comanda_id = ANY($1)
       ORDER BY created_at ASC`,
      [comandaIds]
    )

    return cRows.map(c => ({
      id:       c.id,
      tenantId: c.tenant_id,
      orderId:  c.order_id,
      status:   c.status   as ComandaRecord['status'],
      sequence: c.sequence as number,
      sentAt:   c.sent_at  as Date,
      readyAt:  c.ready_at as Date | null,
      items: iRows
        .filter(i => i.comanda_id === c.id)
        .map(i => ({
          id:        i.id         as string,
          comandaId: i.comanda_id as string,
          productId: i.product_id as string,
          quantity:  i.quantity   as number,
          modifiers: (i.modifiers ?? []) as { name: string; priceAdjustment: number }[],
          notes:     i.notes      as string | null,
          status:    i.status     as ComandaItemRecord['status'],
          createdAt: i.created_at as Date,
        })),
    }))
  }

  async nextSequence(orderId: string): Promise<number> {
    const { rows } = await this.pool.query(
      `SELECT COALESCE(MAX(sequence), 0) + 1 AS next
       FROM comandas WHERE order_id = $1`,
      [orderId]
    )
    return rows[0].next as number
  }

  async create(
    comanda: Omit<ComandaRecord, 'sentAt' | 'readyAt'>,
    items:   Omit<ComandaItemRecord, 'id' | 'createdAt'>[]
  ): Promise<ComandaRecord> {
    const client = await this.pool.connect()
    try {
      await client.query('BEGIN')

      const { rows } = await client.query(
        `INSERT INTO comandas (id, tenant_id, order_id, status, sequence)
         VALUES (gen_random_uuid(), $1, $2, $3, $4)
         RETURNING id, tenant_id, order_id, status, sequence, sent_at, ready_at`,
        [comanda.tenantId, comanda.orderId, comanda.status, comanda.sequence]
      )
      const savedComanda = rows[0]

      for (const item of items) {
        await client.query(
          `INSERT INTO comanda_items (id, comanda_id, product_id, quantity, modifiers, notes, status)
           VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6)`,
          [savedComanda.id, item.productId, item.quantity,
           JSON.stringify(item.modifiers), item.notes ?? null, item.status]
        )
      }

      await client.query('COMMIT')

      return {
        id:       savedComanda.id       as string,
        tenantId: savedComanda.tenant_id as string,
        orderId:  savedComanda.order_id  as string,
        status:   savedComanda.status    as ComandaRecord['status'],
        sequence: savedComanda.sequence  as number,
        sentAt:   savedComanda.sent_at   as Date,
        readyAt:  savedComanda.ready_at  as Date | null,
      }
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  }

  async updateStatus(
    id:       string,
    tenantId: string,
    status:   ComandaRecord['status']
  ): Promise<void> {
    await this.pool.query(
      `UPDATE comandas
       SET status   = $1,
           ready_at = CASE WHEN $4 = 'READY' THEN NOW() ELSE ready_at END
       WHERE id = $2 AND tenant_id = $3`,
      [status, id, tenantId, status]
    )
  }
}
