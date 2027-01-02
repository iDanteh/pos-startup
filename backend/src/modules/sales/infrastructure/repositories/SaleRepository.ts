import { Pool, PoolClient } from 'pg'
import {
  ISaleRepository,
  SaleSnapshot,
  SaleItemSnapshot,
  PaymentSnapshot,
  CashSessionSnapshot,
} from '../../domain/repositories/ISaleRepository'

export class SaleRepository implements ISaleRepository {
  constructor(private pool: Pool) {}

  // ── Cash sessions ──────────────────────────────────────────────────────

  async findOpenSession(tenantId: string, terminalId: string): Promise<CashSessionSnapshot | null> {
    const { rows } = await this.pool.query(
      `SELECT id, tenant_id, terminal_id, user_id, status,
              opening_cash::float, closing_cash::float, opened_at, closed_at
       FROM cash_sessions
       WHERE tenant_id = $1 AND terminal_id = $2 AND status = 'OPEN'
       LIMIT 1`,
      [tenantId, terminalId]
    )
    return rows.length ? this.toSession(rows[0]) : null
  }

  async findSessionById(id: string, tenantId: string): Promise<CashSessionSnapshot | null> {
    const { rows } = await this.pool.query(
      `SELECT id, tenant_id, terminal_id, user_id, status,
              opening_cash::float, closing_cash::float, opened_at, closed_at
       FROM cash_sessions
       WHERE id = $1 AND tenant_id = $2`,
      [id, tenantId]
    )
    return rows.length ? this.toSession(rows[0]) : null
  }

  async saveSession(s: CashSessionSnapshot, client?: PoolClient): Promise<void> {
    const c = client ?? this.pool
    await c.query(
      `INSERT INTO cash_sessions
         (id, tenant_id, terminal_id, user_id, status, opening_cash, opened_at)
       VALUES ($1, $2, $3, $4, $5, $6, NOW())`,
      [s.id, s.tenantId, s.terminalId, s.userId, s.status, s.openingCash]
    )
  }

  async closeSession(id: string, tenantId: string, closingCash: number, client?: PoolClient): Promise<void> {
    const c = client ?? this.pool
    await c.query(
      `UPDATE cash_sessions
       SET status = 'CLOSED', closing_cash = $1, closed_at = NOW()
       WHERE id = $2 AND tenant_id = $3`,
      [closingCash, id, tenantId]
    )
  }

  // ── Sales ──────────────────────────────────────────────────────────────

  async findById(id: string, tenantId: string): Promise<SaleSnapshot | null> {
    const { rows } = await this.pool.query(
      `SELECT id, tenant_id, cash_session_id, terminal_id, user_id,
              status, channel, subtotal::float, tax_amount::float,
              discount_amount::float, total::float, notes, created_at, closed_at
       FROM sales
       WHERE id = $1 AND tenant_id = $2`,
      [id, tenantId]
    )
    return rows.length ? this.toSale(rows[0]) : null
  }

  async saveSale(s: SaleSnapshot, client: PoolClient): Promise<void> {
    await client.query(
      `INSERT INTO sales
         (id, tenant_id, cash_session_id, terminal_id, user_id,
          status, channel, subtotal, tax_amount, discount_amount, total,
          notes, created_at, closed_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,NOW(),$13)`,
      [
        s.id, s.tenantId, s.cashSessionId, s.terminalId, s.userId,
        s.status, s.channel, s.subtotal, s.taxAmount, s.discountAmount, s.total,
        s.notes, s.closedAt,
      ]
    )
  }

  async saveItems(items: SaleItemSnapshot[], client: PoolClient): Promise<void> {
    for (const i of items) {
      await client.query(
        `INSERT INTO sale_items
           (id, sale_id, product_id, unit_price, unit_cost, quantity, tax_rate, tax_included,
            discount_amount, subtotal, tax_amount, total, notes)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
        [
          i.id, i.saleId, i.productId, i.unitPrice, i.unitCost, i.quantity,
          i.taxRate, i.taxIncluded, i.discountAmount,
          i.subtotal, i.taxAmount, i.total, i.notes,
        ]
      )
    }
  }

  async savePayments(payments: PaymentSnapshot[], client: PoolClient): Promise<void> {
    for (const p of payments) {
      await client.query(
        `INSERT INTO payments
           (id, sale_id, method, amount, reference, cash_tendered, cash_change, processed_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,NOW())`,
        [p.id, p.saleId, p.method, p.amount, p.reference, p.cashTendered, p.cashChange]
      )
    }
  }

  async voidSale(id: string, tenantId: string, client: PoolClient): Promise<void> {
    await client.query(
      `UPDATE sales SET status = 'VOIDED' WHERE id = $1 AND tenant_id = $2`,
      [id, tenantId]
    )
  }

  // ── Mapeos ─────────────────────────────────────────────────────────────

  private toSession(r: Record<string, unknown>): CashSessionSnapshot {
    return {
      id:          r['id']           as string,
      tenantId:    r['tenant_id']    as string,
      terminalId:  r['terminal_id']  as string,
      userId:      r['user_id']      as string,
      status:      r['status']       as 'OPEN' | 'CLOSED',
      openingCash: r['opening_cash'] as number,
      closingCash: (r['closing_cash'] as number | null) ?? null,
      openedAt:    r['opened_at']    as Date,
      closedAt:    (r['closed_at']   as Date | null) ?? null,
    }
  }

  private toSale(r: Record<string, unknown>): SaleSnapshot {
    return {
      id:             r['id']              as string,
      tenantId:       r['tenant_id']       as string,
      cashSessionId:  (r['cash_session_id'] as string | null) ?? null,
      terminalId:     (r['terminal_id']    as string | null) ?? null,
      userId:         r['user_id']         as string,
      status:         r['status']          as 'OPEN' | 'CLOSED' | 'VOIDED',
      channel:        r['channel']         as 'POS' | 'ONLINE' | 'DELIVERY',
      subtotal:       r['subtotal']        as number,
      taxAmount:      r['tax_amount']      as number,
      discountAmount: r['discount_amount'] as number,
      total:          r['total']           as number,
      notes:          (r['notes']          as string | null) ?? null,
      createdAt:      r['created_at']      as Date,
      closedAt:       (r['closed_at']      as Date | null) ?? null,
    }
  }
}
