import { Pool            } from 'pg'
import { SaleResponseDto } from '../../dtos/SaleDtos'

export interface ListSalesQuery {
  tenantId:      string
  cashSessionId?: string
  page?:          number
  limit?:         number
}

export class ListSalesHandler {
  constructor(private pool: Pool) {}

  async execute(query: ListSalesQuery): Promise<{ items: SaleResponseDto[]; total: number }> {
    const page   = Math.max(1, query.page  ?? 1)
    const limit  = Math.min(100, query.limit ?? 50)
    const offset = (page - 1) * limit

    const conditions: string[] = ["s.tenant_id = $1", "s.status != 'VOIDED'"]
    const params: unknown[]    = [query.tenantId]

    if (query.cashSessionId) {
      params.push(query.cashSessionId)
      conditions.push(`s.cash_session_id = $${params.length}`)
    }

    const where = conditions.join(' AND ')

    const countResult = await this.pool.query(
      `SELECT COUNT(*) FROM sales s WHERE ${where}`, params
    )
    const total = parseInt(countResult.rows[0].count, 10)

    const { rows } = await this.pool.query(
      `SELECT s.id, s.status, s.cash_session_id, s.terminal_id,
              s.subtotal::float, s.tax_amount::float,
              s.discount_amount::float, s.total::float,
              s.notes, s.created_at, s.closed_at,
              u.name AS cashier_name
       FROM sales s
       JOIN users u ON u.id = s.user_id
       WHERE ${where}
       ORDER BY s.created_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    )

    // Cargar pagos de todas las ventas en una sola query
    const saleIds: string[] = rows.map((r: { id: string }) => r.id)
    const payRows = saleIds.length
      ? (await this.pool.query(
          `SELECT sale_id, method, amount::float, cash_change::float
           FROM payments WHERE sale_id = ANY($1::uuid[])`,
          [saleIds]
        )).rows
      : []

    const paysBySale = new Map<string, typeof payRows>()
    for (const p of payRows) {
      const list = paysBySale.get(p.sale_id) ?? []
      list.push(p)
      paysBySale.set(p.sale_id, list)
    }

    const items: SaleResponseDto[] = rows.map((r: Record<string, unknown>) => ({
      id:             r['id'] as string,
      status:         r['status'] as 'OPEN' | 'CLOSED' | 'VOIDED',
      cashSessionId:  r['cash_session_id'] as string | null,
      terminalId:     r['terminal_id'] as string | null,
      subtotal:       r['subtotal'] as number,
      taxAmount:      r['tax_amount'] as number,
      discountAmount: r['discount_amount'] as number,
      total:          r['total'] as number,
      cashierName:    r['cashier_name'] as string,
      notes:          (r['notes'] as string | null) ?? null,
      items:          [],   // list no devuelve ítems para mantener el payload pequeño
      payments:       (paysBySale.get(r['id'] as string) ?? []).map(p => ({
        method:     p.method,
        amount:     p.amount,
        cashChange: p.cash_change ?? null,
      })),
      createdAt: r['created_at'] as string,
      closedAt:  (r['closed_at'] as string | null) ?? null,
    }))

    return { items, total }
  }
}
