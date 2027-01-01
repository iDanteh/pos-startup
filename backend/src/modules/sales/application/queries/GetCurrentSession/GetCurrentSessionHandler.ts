import { Pool                    } from 'pg'
import { CashSessionResponseDto  } from '../../dtos/SaleDtos'

export class GetCurrentSessionHandler {
  constructor(private pool: Pool) {}

  async execute(tenantId: string, terminalId: string): Promise<CashSessionResponseDto | null> {
    const { rows } = await this.pool.query(
      `SELECT cs.id, cs.terminal_id, cs.status,
              cs.opening_cash::float, cs.closing_cash::float,
              cs.opened_at, cs.closed_at,
              COUNT(s.id)::int              AS sales_count,
              COALESCE(SUM(s.total), 0)::float  AS sales_total,
              COALESCE(SUM(CASE WHEN p.method = 'CASH'
                THEN p.amount ELSE 0 END), 0)::float AS cash_total,
              COALESCE(SUM(CASE WHEN p.method IN ('CARD_CREDIT','CARD_DEBIT')
                THEN p.amount ELSE 0 END), 0)::float AS card_total
       FROM cash_sessions cs
       LEFT JOIN sales s
         ON s.cash_session_id = cs.id AND s.status = 'CLOSED'
       LEFT JOIN payments p ON p.sale_id = s.id
       WHERE cs.tenant_id = $1 AND cs.terminal_id = $2 AND cs.status = 'OPEN'
       GROUP BY cs.id
       LIMIT 1`,
      [tenantId, terminalId]
    )

    if (!rows.length) return null
    const r = rows[0]

    return {
      id:          r.id,
      terminalId:  r.terminal_id,
      status:      r.status,
      openingCash: r.opening_cash,
      closingCash: r.closing_cash ?? null,
      salesCount:  r.sales_count,
      salesTotal:  r.sales_total,
      cashTotal:   r.cash_total,
      cardTotal:   r.card_total,
      openedAt:    r.opened_at,
      closedAt:    r.closed_at ?? null,
    }
  }
}
