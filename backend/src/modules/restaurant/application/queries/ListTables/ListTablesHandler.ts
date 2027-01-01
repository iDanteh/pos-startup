import { Pool } from 'pg'

export interface TableListItem {
  id:       string
  number:   string
  zone:     string | null
  capacity: number
  status:   string
  currentOrder: {
    id:         string
    guestCount: number
    openedAt:   string
    totalItems: number
  } | null
}

export class ListTablesHandler {
  constructor(private pool: Pool) {}

  async execute(tenantId: string): Promise<TableListItem[]> {
    // JOIN con zona y orden actual en una sola query
    const { rows } = await this.pool.query(
      `SELECT
         rt.id,
         rt.number::text                 AS number,
         z.name                          AS zone_name,
         rt.capacity,
         rt.status,
         rt.current_order_id,
         o.id                            AS order_id,
         o.guest_count,
         o.opened_at,
         COALESCE(item_counts.cnt, 0)    AS total_items
       FROM restaurant_tables rt
       LEFT JOIN zones z ON z.id = rt.zone_id
       LEFT JOIN orders o ON o.id = rt.current_order_id AND o.status = 'OPEN'
       LEFT JOIN LATERAL (
         SELECT COUNT(ci.id)::int AS cnt
         FROM comandas c
         JOIN comanda_items ci ON ci.comanda_id = c.id
         WHERE c.order_id = o.id
           AND ci.status != 'CANCELLED'
       ) item_counts ON TRUE
       WHERE rt.tenant_id = $1 AND rt.is_active = TRUE
       ORDER BY rt.number::integer ASC`,
      [tenantId]
    )

    return rows.map(r => ({
      id:       r.id     as string,
      number:   r.number as string,
      zone:     r.zone_name as string | null,
      capacity: r.capacity  as number,
      status:   r.status    as string,
      currentOrder: r.order_id
        ? {
            id:         r.order_id    as string,
            guestCount: r.guest_count as number,
            openedAt:   (r.opened_at  as Date).toISOString(),
            totalItems: r.total_items as number,
          }
        : null,
    }))
  }
}
